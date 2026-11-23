<?php

require __DIR__ . '/../backend/db.php';

const NAME_MAX_LENGTH = 100;           
const PRICE_MAX       = 99999999.99;   

// Sort choices
$sortOptions = [
    'name'       => ['label' => 'Name (A to Z)',        'sql' => 'p.ProductName ASC'],
    'price_asc'  => ['label' => 'Price (Low to High)',  'sql' => 'p.Price ASC, p.ProductName ASC'],
    'price_desc' => ['label' => 'Price (High to Low)',  'sql' => 'p.Price DESC, p.ProductName ASC'],
];

$keyword  = trim((string) ($_GET['keyword']   ?? ''));
$category = trim((string) ($_GET['category']  ?? ''));
$minPrice = trim((string) ($_GET['min_price'] ?? ''));
$maxPrice = trim((string) ($_GET['max_price'] ?? ''));
$sort     = (string) ($_GET['sort'] ?? 'name');
if (!isset($sortOptions[$sort])) {
    $sort = 'name';
}

$errors     = [];
$categories = [];
$products   = [];
$dbProblem  = false;

try {
    $pdo = get_db();

    $categories = $pdo->query(
        'SELECT CategoryID, CategoryName FROM CATEGORY ORDER BY CategoryID'
    )->fetchAll();
    $validCategoryIds = array_column($categories, 'CategoryID');

    if (mb_strlen($keyword) > NAME_MAX_LENGTH) {
        $errors[] = 'Search text can be at most ' . NAME_MAX_LENGTH . ' characters.';
    }

    if ($category !== '' &&
        !(ctype_digit($category) && in_array((int) $category, $validCategoryIds, true))) {
        $errors[] = 'Please choose a category from the list.';
    }

    foreach ([['Minimum price', $minPrice], ['Maximum price', $maxPrice]] as [$label, $value]) {
        if ($value === '') {
            continue;
        }
        if (!is_numeric($value)) {
            $errors[] = "$label must be a number.";
        } elseif ((float) $value < 0) {
            $errors[] = "$label cannot be negative.";
        } elseif ((float) $value > PRICE_MAX) {
            $errors[] = "$label is too large.";
        }
    }
    if ($minPrice !== '' && $maxPrice !== '' && is_numeric($minPrice) && is_numeric($maxPrice)
        && (float) $minPrice > (float) $maxPrice) {
        $errors[] = 'Minimum price cannot be greater than maximum price.';
    }

    if (!$errors) {
        $where  = ["p.Status = 'Active'"];   
        $params = [];

        if ($keyword !== '') {
            $like     = '%' . addcslashes($keyword, '%_\\') . '%';
            $where[]  = '(p.ProductName LIKE ? OR p.Description LIKE ?)';
            $params[] = $like;
            $params[] = $like;
        }
        if ($category !== '') {
            $where[]  = 'p.CategoryID = ?';
            $params[] = (int) $category;
        }
        if ($minPrice !== '') {
            $where[]  = 'p.Price >= ?';
            $params[] = $minPrice;
        }
        if ($maxPrice !== '') {
            $where[]  = 'p.Price <= ?';
            $params[] = $maxPrice;
        }

        $sql = 'SELECT p.PID, p.ProductName, p.Price, c.CategoryName
                FROM PRODUCT p
                JOIN CATEGORY c ON c.CategoryID = p.CategoryID
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY ' . $sortOptions[$sort]['sql'];

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $products = $stmt->fetchAll();
    }
} catch (PDOException $e) {
    error_log('products.php: ' . $e->getMessage());  
    $dbProblem = true;
}

function e($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
}
?>
<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Products | ShopHub</title>
  <link rel="stylesheet" href="css/style.css">
  <style>
    /* messages for this page only */
    .products-message { margin: 0 0 16px; padding: 12px 14px; border-radius: 8px; font-size: 14px; }
    .products-error   { background: #fdecea; color: #8a1c13; border: 1px solid #f5c2bd; }
    .products-empty   { background: #f3f4f6; color: #444; border: 1px solid #d1d5db; }
    .products-error ul { margin: 6px 0 0 18px; padding: 0; }
    .taskb-form-actions .taskb-outline-link { padding: 12px 20px; font-size: 14px; }
  </style>
</head>

<body class="taskb-store">

  <header class="shop-header">

    <a class="shop-brand" href="index.php">
      <img src="images/ShopHub Logo.png" alt="" class="shophub-brand-icon">
      <span>ShopHub</span>
    </a>
    <nav aria-label="Customer navigation">
      <a href="index.php">Home</a>
      <a href="products.php" aria-current="page">Products</a>
      <a href="checkout.html">Shopping Bag</a>
      <a href="staff-login.html">Staff Login</a>
    </nav>
  </header>

  <main class="taskb-store-main">
    <div class="taskb-page-title">
      <h1>Explore Products</h1>
      <p>Discover something for every style, space, and need.</p>
    </div>

    <section class="taskb-panel">
      <h2>Find Your Next Favorite</h2>

      <form class="taskb-filter-grid" action="products.php" method="get">
        <div>
          <label for="keyword">Search</label>
          <input type="search" id="keyword" name="keyword" maxlength="100"
                 placeholder="Search products..." value="<?= e($keyword) ?>">
        </div>

        <div>
          <label for="category">Category</label>
          <select id="category" name="category">
            <option value="">All Categories</option>
            <?php foreach ($categories as $c): ?>
              <option value="<?= e($c['CategoryID']) ?>"
                <?= (string) $c['CategoryID'] === $category ? 'selected' : '' ?>>
                <?= e($c['CategoryName']) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </div>

        <div>
          <label for="min_price">Minimum Price ($)</label>
          <input type="number" id="min_price" name="min_price" min="0" step="0.01"
                 placeholder="0.00" value="<?= e($minPrice) ?>">
        </div>

        <div>
          <label for="max_price">Maximum Price ($)</label>
          <input type="number" id="max_price" name="max_price" min="0" step="0.01"
                 placeholder="100.00" value="<?= e($maxPrice) ?>">
        </div>

        <div>
          <label for="sort">Sort By</label>
          <select id="sort" name="sort">
            <?php foreach ($sortOptions as $key => $option): ?>
              <option value="<?= e($key) ?>" <?= $key === $sort ? 'selected' : '' ?>>
                <?= e($option['label']) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </div>

        <div class="taskb-form-actions">
          <button type="submit">Search</button>
          <a class="taskb-outline-link" href="products.php">Clear</a>
        </div>
      </form>
    </section>

    <div class="taskb-section-heading">
      <h2>Products</h2>
      <?php if (!$dbProblem && !$errors): ?>
        <p><?= count($products) ?> <?= count($products) === 1 ? 'product' : 'products' ?> found.</p>
      <?php endif; ?>
    </div>

    <?php if ($dbProblem): ?>
      <p class="products-message products-error" role="alert">
        Products are temporarily unavailable. Please try again later.
      </p>
    <?php elseif ($errors): ?>
      <div class="products-message products-error" role="alert">
        Please fix the following:
        <ul>
          <?php foreach ($errors as $message): ?>
            <li><?= e($message) ?></li>
          <?php endforeach; ?>
        </ul>
      </div>
    <?php elseif (!$products): ?>
      <p class="products-message products-empty">
        No products match your search. Try different words or clear the filters.
      </p>
    <?php endif; ?>

    <section class="taskb-product-grid" aria-label="Product results">
      <?php foreach ($products as $p): ?>
        <article class="taskb-product-card">
          <div class="taskb-image-placeholder">Product Image</div>
          <div class="taskb-product-info">
            <small><?= e($p['CategoryName']) ?></small>
            <h3><?= e($p['ProductName']) ?></h3>
            <strong>$<?= number_format((float) $p['Price'], 2) ?></strong>
            <a class="taskb-primary taskb-block" href="product-detail.html?pid=<?= (int) $p['PID'] ?>">View Details</a>
          </div>
        </article>
      <?php endforeach; ?>
    </section>
  </main>

  <footer class="taskb-footer">
    &copy; 2026 ShopHub.
  </footer>
</body>

</html>
