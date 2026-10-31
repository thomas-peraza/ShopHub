
FROM php:8.3-apache

# Install PHP support for MySQL.
RUN docker-php-ext-install pdo_mysql mysqli

# Enable Apache URL rewriting for future development.
RUN a2enmod rewrite

# Allow Apache to read the frontend files.
WORKDIR /var/www/html
