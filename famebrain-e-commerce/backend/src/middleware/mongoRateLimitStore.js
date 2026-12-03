import mongoose from "mongoose";

const COLLECTION_NAME = "rate_limit_counters";

export default class MongoRateLimitStore {
  constructor(namespace) {
    this.namespace = namespace;
    this.windowMs = 0;
    this.collectionPromise = undefined;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  getCollection() {
    if (!this.collectionPromise) {
      const collection = mongoose.connection.getClient()
        .db(mongoose.connection.name)
        .collection(COLLECTION_NAME);
      this.collectionPromise = collection.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0, name: "rate_limit_expiry" }
      ).then(() => collection).catch((error) => {
        this.collectionPromise = undefined;
        throw error;
      });
    }

    return this.collectionPromise;
  }

  getWindow(key, now = Date.now()) {
    const bucket = Math.floor(now / this.windowMs);
    return {
      id: `${this.namespace}:${bucket}:${key}`,
      resetTime: new Date((bucket + 1) * this.windowMs),
    };
  }

  async increment(key) {
    const collection = await this.getCollection();
    const now = Date.now();
    const { id, resetTime } = this.getWindow(key, now);
    let counter;

    try {
      counter = await collection.findOneAndUpdate(
        { _id: id },
        {
          $inc: { totalHits: 1 },
          $setOnInsert: { namespace: this.namespace, expiresAt: resetTime },
        },
        { upsert: true, returnDocument: "after" }
      );
    } catch (error) {
      if (error?.code !== 11000) {
        throw error;
      }
      counter = await collection.findOneAndUpdate(
        { _id: id },
        { $inc: { totalHits: 1 } },
        { returnDocument: "after" }
      );
    }

    if (!counter) {
      throw new Error("Could not update the shared rate limit counter.");
    }
    return { totalHits: counter.totalHits, resetTime };
  }

  async get(key) {
    const collection = await this.getCollection();
    const { id, resetTime } = this.getWindow(key);
    const counter = await collection.findOne({ _id: id });
    return counter ? { totalHits: counter.totalHits, resetTime } : undefined;
  }

  async decrement(key) {
    const collection = await this.getCollection();
    const { id } = this.getWindow(key);
    await collection.updateOne(
      { _id: id, totalHits: { $gt: 0 } },
      { $inc: { totalHits: -1 } }
    );
  }

  async resetKey(key) {
    const collection = await this.getCollection();
    const { id } = this.getWindow(key);
    await collection.deleteOne({ _id: id });
  }

  async resetAll() {
    const collection = await this.getCollection();
    await collection.deleteMany({ namespace: this.namespace });
  }
}
