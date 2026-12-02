import mongoose from "mongoose";

const systemStateSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
});

export default mongoose.model("SystemState", systemStateSchema);
