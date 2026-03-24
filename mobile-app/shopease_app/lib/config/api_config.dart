class ApiConfig {
  // Base URL for the API
  static const String baseUrl = 'http://localhost:3000/api';
  
  // Endpoints
  static const String auth = '/auth';
  static const String users = '/users';
  static const String products = '/products';
  static const String categories = '/categories';
  static const String orders = '/orders';
  static const String cart = '/cart';
  static const String wishlist = '/wishlist';
  static const String reviews = '/reviews';
  static const String upload = '/upload';
  
  // Auth endpoints
  static const String register = '$auth/register';
  static const String login = '$auth/login';
  static const String adminLogin = '$auth/admin/login';
  static const String verifyToken = '$auth/verify';
  
  // User endpoints
  static const String userProfile = '$users/profile';
  static const String userStats = '$users/stats';
  static const String changePassword = '$users/change-password';
  
  // Product endpoints
  static const String productList = products;
  static const String productSearch = '$products/search/query';
  static const String popularProducts = '$products/popular/list';
  static const String categoriesList = '$products/categories/list';
  
  // Order endpoints
  static const String myOrders = '$orders/my-orders';
  
  // Cart endpoints
  static const String cartSummary = '$cart/summary';
  
  // Wishlist endpoints
  static const String checkWishlist = '$wishlist/check';
  
  // Upload endpoints
  static const String paymentScreenshot = '$upload/payment-screenshot';
  
  // Admin endpoints
  static const String adminDashboard = '/admin/dashboard';
  static const String adminOrders = '/admin/orders';
  static const String adminUsers = '/admin/users';
  static const String adminProducts = '/admin/products';
  static const String pendingPayments = '$upload/admin/pending-payments';
  
  // Timeout duration
  static const Duration timeout = Duration(seconds: 30);
  
  // Headers
  static Map<String, String> get headers => {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  
  // Auth headers
  static Map<String, String> authHeaders(String token) => {
    ...headers,
    'Authorization': 'Bearer $token',
  };
}
