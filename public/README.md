# PharmaCare - Online Pharmacy Platform

## Overview

PharmaCare is a simplified, responsive e-commerce platform designed for an online pharmacy. It allows users to browse a catalog of health products, filter and search for specific items, view detailed product information, manage a shopping cart, and complete a simulated checkout process. 

The project was built with a focus on clean, readable code, intuitive UI/UX design, and high performance, strictly adhering to vanilla web technologies without relying on heavy external styling libraries or JavaScript frameworks.

## Features

- **Home Page**: Features a welcoming hero section and highlights a dynamically rendered grid of "Featured Products".
- **Product Listing Page**: 
  - Displays a comprehensive list of available products.
  - Includes a sidebar for filtering products by category (e.g., Vitamins, Pain Relief, First Aid).
  - Features a real-time search bar that filters products by name or category.
- **Product Detail Page**: Shows an enlarged product image, detailed description, category, pricing, and a quantity selector for adding multiple items to the cart at once.
- **Dynamic Shopping Cart**: 
  - Items are saved to the browser's `localStorage`, ensuring the cart persists across page reloads.
  - Users can adjust item quantities or remove items entirely.
  - Automatically calculates subtotal, taxes (5%), shipping costs, and the final order total.
  - Features a dynamic cart badge in the navigation bar that updates globally when items are added.
- **Checkout Process**: 
  - Simulates a secure checkout experience requiring shipping and payment information.
  - Includes built-in HTML5 form validation.
  - Displays a final order summary before submission.
  - Simulates a processing delay before clearing the cart and displaying a success message with a generated order number.
- **Responsive Design**: The layout adapts seamlessly to desktop, tablet, and mobile devices using CSS Grid and Flexbox.

## Technologies Used

- **HTML5**: Structured using semantic elements (`<header>`, `<main>`, `<section>`, `<article>`, `<footer>`) to improve accessibility and SEO. ARIA labels are included for screen readers.
- **CSS3 (Vanilla)**: 
  - Custom CSS variables (`:root`) for consistent theming and easy color management.
  - CSS Grid and Flexbox for modern, responsive layouts.
  - No external frameworks (like Bootstrap or Tailwind) were used, demonstrating advanced pure CSS capabilities while keeping the application incredibly lightweight.
- **JavaScript (Vanilla)**: 
  - Handles all interactivity, DOM manipulation, state management, and URL parameter parsing.
  - No external libraries (like React or jQuery) were used.
- **Font Awesome**: Used via CDN to provide standard, recognizable icons for navigation and actions (e.g., shopping cart, search, trash).

## Project Structure

```text
online-pharmacy/
│
├── index.html           # The home page
├── products.html        # The product listing and filtering page
├── product-detail.html  # Dynamic page for individual product details
├── cart.html            # The shopping cart management page
├── checkout.html        # The simulated checkout form and success view
│
├── css/
│   └── styles.css       # Global stylesheet containing all layout, typography, and color rules
│
└── js/
    ├── products.js      # The mock database containing product information (array of objects)
    └── main.js          # Core logic for cart management, local storage, and reusable UI functions
```

## How to Run the Project

Because the application uses URL parameters (`window.location.search`) to dynamically load product details, simply double-clicking the HTML files (opening them via the `file://` protocol) may cause unexpected behavior or CORS restrictions in some modern browsers. 

It is highly recommended to serve the files using a local web server.

### Prerequisites
- A modern web browser (Chrome, Firefox, Safari, Edge).
- A local server environment.

### Using Python (Recommended)
If you have Python installed on your system, you can easily start a local server.

1. Open your terminal or command prompt.
2. Navigate to the root directory of the project (`online-pharmacy`).
3. Run the following command:
   ```bash
   # For Python 3
   python3 -m http.server 8000
   
   # For older Python 2 versions
   python -m SimpleHTTPServer 8000
   ```
4. Open your web browser and navigate to `http://localhost:8000`.

### Using Node.js / npm
If you prefer using Node.js, you can use the `http-server` package.

1. Install it globally (if you haven't already):
   ```bash
   npm install -g http-server
   ```
2. Navigate to the project directory and run:
   ```bash
   http-server -p 8000
   ```
3. Open your web browser and navigate to `http://localhost:8000`.

## Testing and Validation Notes
- **W3C Validation**: The HTML and CSS are written to comply with modern W3C standards.
- **Accessibility**: Semantic HTML and ARIA labels (`aria-label`, `aria-labelledby`) have been implemented to ensure basic screen-reader compatibility.
- **Browser Compatibility**: The design utilizes standardized CSS properties supported by all modern browsers.
