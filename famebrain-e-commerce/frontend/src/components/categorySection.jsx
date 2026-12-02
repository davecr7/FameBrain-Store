function CategorySection({ categories, selectedCategory, onSelectCategory }) {
  return (
    <section className="categories" id="categories">
      <h2>Shop by Category</h2>
      <div className="category-list">
        <button
          className={`category-card${selectedCategory === "All" ? " selected" : ""}`}
          type="button"
          aria-pressed={selectedCategory === "All"}
          onClick={() => onSelectCategory("All")}
        >
          <h3>All Products</h3>
        </button>
        {categories.map((category) => (
          <button
            className={`category-card${selectedCategory === category ? " selected" : ""}`}
            key={category}
            type="button"
            aria-pressed={selectedCategory === category}
            onClick={() => onSelectCategory(category)}
          >
            <h3>{category}</h3>
          </button>
        ))}
      </div>
    </section>
  );
}

export default CategorySection;