# ShopHub Backend (Phase 4)

PHP 8.3 + PDO (MySQL). Logic lives in `backend/`, outside the web root.
The thin endpoint files in `frontend/api/` are what the browser calls.

```
backend/
  bootstrap.php        include this at the top of every endpoint
  config/database.php  db() -> shared PDO connection (settings from env vars)
  lib/http.php         JSON responses, input helpers, error handling (run_api)
  lib/auth.php         staff sessions: current_staff(), require_staff('Manager')
  src/catalog.php      categories, product search, product details
  src/checkout.php     place_order() - one transaction, stock-checked
  src/staff.php        staff_login(), staff_logout()
frontend/api/
  categories.php  products.php  checkout.php
  staff/login.php  staff/logout.php  staff/me.php
```

## Running it

1. `cp .env.example .env` and fill in the two passwords.
2. `docker compose up --build`
3. Load the schema and sample data once (phpMyAdmin at http://localhost:8081, or the `db` container).
4. API base URL: http://localhost:8080/api/

The `web` service reads its DB settings from `compose.yaml` (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).

## Endpoints

All responses are JSON. Errors look like `{ "error": "message" }` with a 4xx/5xx status.

| Method | URL | Purpose |
|---|---|---|
| GET | `/api/categories.php` | All categories |
| GET | `/api/products.php` | Active products. Optional: `q`, `category`, `size`, `color`, `min_price`, `max_price`, `in_stock=1`, `sort` (`name`, `price_asc`, `price_desc`, `newest`) |
| GET | `/api/products.php?pid=5` | One product with its variants (VID, Size, Color, StockQuantity) |
| POST | `/api/checkout.php` | Place an order (JSON body below) |
| POST | `/api/staff/login.php` | `{ "email", "password" }` - starts a session |
| POST | `/api/staff/logout.php` | Ends the session |
| GET | `/api/staff/me.php` | Logged-in staff member, or 401 |

### Checkout body

```json
{
  "customer": { "fname": "Olivia", "lname": "Martinez",
                "email": "olivia@example.com", "address": "1204 Elm St, Dallas TX" },
  "items": [ { "vid": 1, "quantity": 2 }, { "vid": 20, "quantity": 1 } ]
}
```

- Prices come from the database, never from the browser.
- Stock is checked and decremented inside one transaction. If any item is short, the
  whole order is rejected with `409` and nothing changes.
- An existing customer (same email) is reused; otherwise a new CUSTOMER row is created.

### Frontend example

```js
const res  = await fetch('api/products.php?q=hoodie&sort=price_asc');
const data = await res.json();
if (!res.ok) alert(data.error); else render(data.products);

await fetch('api/checkout.php', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ customer, items })
});
```

## Rules for adding endpoints

- Always use prepared statements (`$db->prepare(...)->execute([...])`). Never put request
  values directly into SQL.
- Staff-only endpoints start with `require_staff();` (or `require_staff('Manager')`).
- Wrap the handler in `run_api(function () { ... });` so errors return clean JSON.

## Next up

Staff endpoints for inventory (with INVENTORY_UPDATE logging), order status updates, and reports.
