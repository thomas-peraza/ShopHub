<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ShopHub | Home</title>
  <link rel="stylesheet" href="css/style.css">
</head>

<body class="taskb-store">

  <header class="shop-header">
    <a class="shop-brand" href="index.php">
      <img src="images/ShopHub Logo.png" alt="" class="shophub-brand-icon">
      <span>ShopHub</span>
    </a>

    <nav aria-label="Customer navigation">
      <a href="index.php" aria-current="page">Home</a>
      <a href="products.php">Products</a>
      <a href="checkout.html">Shopping Bag</a>
      <a href="staff-login.html">Staff Login</a>
    </nav>
  </header>

  <main class="taskb-store-main">

    <section class="taskb-panel shophub-hero">

      <div class="taskb-page-title">
        <h1>Welcome to ShopHub</h1>
        <p>Everyday style, effortlessly found.</p>
      </div>

      <img src="images/banner.jpg" alt="Curated neutral-toned clothing hanging on a rack in a sunlit boutique"
        class="shophub-hero-banner">

      <div class="shophub-hero-actions">
        <p>Find your next favorite look.</p>

        <div class="taskb-button-row">
          <a href="products.php" class="taskb-primary">
            Shop Now
          </a>
          <a href="checkout.html" class="taskb-outline-link">
            View Shopping Bag
          </a>
        </div>
      </div>

    </section>

    <section class="taskb-panel">
      <h2>Shop by Category</h2>
      <p class="taskb-muted">
        Explore pieces made for every day.
      </p>

      <div class="taskb-product-grid">

        <article class="taskb-product-card">
          <div class="taskb-image-placeholder">
            <img src="images/products/shirts.jpg" alt="T-Shirts">
          </div>
          <div class="taskb-product-info">
            <h3>T-Shirts</h3>
            <p>Comfortable everyday essentials.</p>
            <a href="products.php?category=1" class="taskb-primary taskb-block">
              Browse Products
            </a>
          </div>
        </article>

        <article class="taskb-product-card">
          <div class="taskb-image-placeholder">
            <img src="images/products/hoodies.jpg" alt="Hoodies">
          </div>
          <div class="taskb-product-info">
            <h3>Hoodies</h3>
            <p>Relaxed, versatile layers.</p>
            <a href="products.php?category=2" class="taskb-primary taskb-block">
              Browse Products
            </a>
          </div>
        </article>

        <article class="taskb-product-card">
          <div class="taskb-image-placeholder">
            <img src="images/products/jeans.jpg" alt="Jeans">
          </div>
          <div class="taskb-product-info">
            <h3>Jeans</h3>
            <p>Your perfect everyday fit.</p>
            <a href="products.php?category=3" class="taskb-primary taskb-block">
              Browse Products
            </a>
          </div>
        </article>

        <article class="taskb-product-card">
          <div class="taskb-image-placeholder">
            <img src="images/products/accessory.jpg" alt="Accessories">
          </div>
          <div class="taskb-product-info">
            <h3>Accessories</h3>
            <p>Finishing touches for every look.</p>
            <a href="products.php?category=5" class="taskb-primary taskb-block">
              Browse Products
            </a>
          </div>
        </article>

      </div>
    </section>

    <section class="taskb-panel">
      <h2>Featured Products</h2>
      <p class="taskb-muted">
        A few favorites from our collection.
      </p>

      <div class="taskb-product-grid">

        <article class="taskb-product-card">
          <div class="taskb-image-placeholder catalog-product-image">
            <img src="images/products/classic-tee.jpg" alt="Classic Crew Tee">
          </div>
          <div class="taskb-product-info">
            <small>T-Shirts</small>
            <h3>Classic Crew Tee</h3>
            <p class="price">$19.99</p>
            <a href="product-detail.html?pid=1" class="taskb-primary taskb-block">
              View Details
            </a>
          </div>
        </article>

        <article class="taskb-product-card">
          <div class="taskb-image-placeholder catalog-product-image">
            <img src="images/products/everyday-hoodie.jpg" alt="Everyday Hoodie">
          </div>
          <div class="taskb-product-info">
            <small>Hoodies</small>
            <h3>Everyday Hoodie</h3>
            <p class="price">$49.99</p>
            <a href="product-detail.html?pid=5" class="taskb-primary taskb-block">
              View Details
            </a>
          </div>
        </article>

        <article class="taskb-product-card">
          <div class="taskb-image-placeholder catalog-product-image">
            <img src="images/products/slim-fit-jeans.jpg" alt="Slim Fit Jeans">
          </div>
          <div class="taskb-product-info">
            <small>Jeans</small>
            <h3>Slim Fit Jeans</h3>
            <p class="price">$64.00</p>
            <a href="product-detail.html?pid=8" class="taskb-primary taskb-block">
              View Details
            </a>
          </div>
        </article>

      </div>
    </section>

  </main>

  <footer class="taskb-footer">
    &copy; 2026 ShopHub.
  </footer>

</body>

</html>