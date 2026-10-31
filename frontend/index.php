
<?php
$pageTitle = "ShopHub Development Environment";
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1.0">
    <title><?php echo $pageTitle; ?></title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>

    <header>
        <h1>ShopHub</h1>

        <nav aria-label="Customer navigation">
            <a href="products.html">Products</a>
            <a href="checkout.html">Shopping Bag</a>
        </nav>
    </header>

    <main>
        <h2><?php echo $pageTitle; ?></h2>

        <section class="card">
            <p>PHP is running successfully!</p>
            <p>
                PHP version:
                <?php echo PHP_VERSION; ?>
            </p>
            <p>
                This is a temporary development homepage.
            </p>
        </section>
    </main>

    <footer>
        <p>ShopHub — CS 4347 Database Systems</p>
    </footer>

</body>
</html>
