# ShopEase – E-commerce System

A full-featured e-commerce system with Flutter mobile app, Node.js backend, MySQL database, and React.js admin dashboard.

## Project Structure

```
ShopEase/
├── backend/              # Node.js + Express API server
├── admin-dashboard/      # React.js admin dashboard
├── mobile-app/          # Flutter mobile app
├── database/            # MySQL database schema and scripts
├── uploads/             # Payment screenshots and file uploads
└── README.md           # This file
```

## Technologies Used

| Component | Technology | Purpose |
|-----------|------------|---------|
| User App | Flutter (Dart) | Mobile app for product browsing, cart, checkout |
| Admin Dashboard | React.js | Web dashboard for product/order management |
| Backend | Node.js + Express | API server and business logic |
| Database | MySQL | Store users, products, orders, payments |

## Features

### User Mobile App (Flutter)
- User registration & login
- Product browsing with search & filters
- Shopping cart & wishlist
- Checkout with COD and Mobile Banking
- Payment screenshot upload
- Order tracking
- Reviews & ratings

### Admin Dashboard (React.js)
- Admin authentication
- Product management (CRUD)
- Order management & status updates
- Payment verification (approve/reject screenshots)
- User management
- Analytics & reports

## Getting Started

1. Set up MySQL database
2. Run Node.js backend server
3. Start React.js admin dashboard
4. Run Flutter mobile app

## Database Schema

- Users Table: id, name, email, phone, password
- Products Table: id, name, category, price, description, stock, images
- Orders Table: id, user_id, products, total_amount, status, payment_method, screenshot_path
- Admin Table: id, name, email, password
- Reviews Table: id, user_id, product_id, rating, comment
