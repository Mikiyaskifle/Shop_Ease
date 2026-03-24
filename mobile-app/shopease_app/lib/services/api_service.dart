import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:image_picker/image_picker.dart';
import 'package:fluttertoast/fluttertoast.dart';
import '../models/user.dart';
import '../models/product.dart';
import '../models/category.dart';
import '../models/cart.dart';
import '../models/order.dart';

class ApiService {
  static const String _webBaseUrl = 'http://localhost:3001/api'; // For emulator/web
  static const String _mobileBaseUrl = 'http://192.168.0.83:3001/api'; // For mobile

  static String get baseUrl {
    // Use localhost for web/Chrome, mobile IP for actual devices
    try {
      if (defaultTargetPlatform == TargetPlatform.android || 
          defaultTargetPlatform == TargetPlatform.iOS) {
        return _mobileBaseUrl;
      }
    } catch (e) {
      // Fallback to localhost for web
    }
    return _webBaseUrl;
  }

  static Future<Map<String, dynamic>> _makeRequest(String endpoint, Map<String, dynamic>? data, {String? token}) async {
    final url = Uri.parse('$baseUrl$endpoint');
    print('🔍 DEBUG: Making request to: $url');
    print('🔍 DEBUG: Base URL: $baseUrl');
    print('🔍 DEBUG: Endpoint: $endpoint');
    print('🔍 DEBUG: Request data: $data');
    
    final headers = {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };

    try {
      final response = await http.post(url, headers: headers, body: jsonEncode(data));
      
      print('🔍 DEBUG: Response status: ${response.statusCode}');
      print('🔍 DEBUG: Response body: ${response.body}');
      
      if (response.statusCode == 200 || response.statusCode == 201) {
        return jsonDecode(response.body);
      } else {
        print('🔍 DEBUG: Request failed with status: ${response.statusCode}');
        throw Exception('Request failed with status: ${response.statusCode}, body: ${response.body}');
      }
    } catch (e) {
      print('🔍 DEBUG: Network error: $e');
      throw Exception('Network error: $e');
    }
  }

  static Future<Map<String, dynamic>> makeGetRequest(String endpoint, {String? token}) async {
    final url = Uri.parse('$baseUrl$endpoint');
    print('🔍 DEBUG: GET request to: $url');
    print('🔍 DEBUG: Base URL: $baseUrl');
    print('🔍 DEBUG: Endpoint: $endpoint');
    
    final headers = {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };

    try {
      final response = await http.get(url, headers: headers);
      
      print('🔍 DEBUG: GET Response status: ${response.statusCode}');
      print('🔍 DEBUG: GET Response body: ${response.body}');
      
      if (response.statusCode == 200) {
        return jsonDecode(response.body);
      } else {
        print('🔍 DEBUG: GET Request failed with status: ${response.statusCode}');
        throw Exception('Request failed with status: ${response.statusCode}');
      }
    } catch (e) {
      print('🔍 DEBUG: GET Network error: $e');
      throw Exception('Network error: $e');
    }
  }

  static Future<Map<String, dynamic>> _makeGetRequest(String endpoint, {String? token}) async {
    final url = Uri.parse('$baseUrl$endpoint');
    final headers = {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };

    try {
      final response = await http.get(url, headers: headers);
      
      if (response.statusCode == 200) {
        return jsonDecode(response.body);
      } else {
        throw Exception('Request failed with status: ${response.statusCode}');
      }
    } catch (e) {
      throw Exception('Network error: $e');
    }
  }

  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('auth_token');
  }

  static Future<void> saveToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('auth_token', token);
  }

  static Future<void> removeToken() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
  }

  // Auth methods
  static Future<bool> login(String email, String password, {bool isAdmin = false}) async {
    try {
      final endpoint = isAdmin ? '/auth/admin/login' : '/auth/login';
      final response = await _makeRequest(endpoint, {
        'email': email,
        'password': password,
      });

      if (response['success']) {
        await saveToken(response['data']['token']);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  static Future<bool> register(String name, String email, String phone, String password) async {
    try {
      print('Registering user: $name, $email, $phone');
      print('Using baseUrl: $baseUrl');
      
      final response = await _makeRequest('/auth/register', {
        'name': name,
        'email': email,
        'phone': phone,
        'password': password,
      });

      print('Registration response: $response');

      if (response['success']) {
        await saveToken(response['data']['token']);
        return true;
      } else {
        print('Registration failed: ${response['message']}');
        return false;
      }
    } catch (e) {
      print('Registration error: $e');
      return false;
    }
  }

  static Future<Map<String, dynamic>> getUserProfile() async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    return await _makeGetRequest('/auth/profile', token: token);
  }

  static Future<bool> updateUserProfile(Map<String, dynamic> profileData) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/auth/profile', profileData, token: token);
    return response['success'] ?? false;
  }

  // Product methods
  static Future<Map<String, dynamic>> getProductById(int productId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    return await _makeGetRequest('/products/$productId', token: token);
  }

  static Future<Map<String, dynamic>> getProducts() async {
    // Allow browsing products without login
    final token = await getToken();
    return await _makeGetRequest('/products', token: token);
  }

  static Future<Map<String, dynamic>> getCategories() async {
    // Allow browsing categories without login
    final token = await getToken();
    return await _makeGetRequest('/products/categories', token: token);
  }

  static Future<Map<String, dynamic>> getPopularProducts() async {
    // Allow browsing popular products without login
    final token = await getToken();
    return await _makeGetRequest('/products/popular', token: token);
  }

  static Future<Map<String, dynamic>> searchProducts(String query) async {
    // Allow searching products without login
    final token = await getToken();
    return await _makeGetRequest('/products/search?q=$query', token: token);
  }

  // Cart methods
  static Future<Map<String, dynamic>> getCart() async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    return await _makeGetRequest('/cart', token: token);
  }

  static Future<Map<String, dynamic>> addToCart(int productId, int quantity) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/cart/add', {
      'product_id': productId,
      'quantity': quantity,
    }, token: token);

    return response;
  }

  static Future<Map<String, dynamic>> updateCartItem(int productId, int quantity) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/cart/update', {
      'product_id': productId,
      'quantity': quantity,
    }, token: token);

    return response;
  }

  static Future<Map<String, dynamic>> removeFromCart(int productId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/cart/remove/$productId', null, token: token);

    return response;
  }

  static Future<Map<String, dynamic>> clearCart() async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/cart/clear', null, token: token);

    return response;
  }

  // Wishlist methods
  static Future<Map<String, dynamic>> getWishlist() async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    return await _makeGetRequest('/wishlist', token: token);
  }

  static Future<Map<String, dynamic>> addToWishlist(int productId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/wishlist/add', {
      'product_id': productId,
    }, token: token);

    return response;
  }

  static Future<Map<String, dynamic>> removeFromWishlist(int productId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/wishlist/remove/$productId', null, token: token);
    return response;
  }

  static Future<Map<String, dynamic>> clearWishlist() async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/wishlist/clear', null, token: token);
    return response;
  }

  static Future<Map<String, dynamic>> moveToCart(int productId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/wishlist/move-to-cart/$productId', null, token: token);
    return response;
  }

  // Order methods
  static Future<Map<String, dynamic>> getUserOrders() async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    return await _makeGetRequest('/orders', token: token);
  }

  static Future<bool> createOrder(Map<String, dynamic> orderData) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/orders/create', orderData, token: token);
    return response['success'] ?? false;
  }

  // Review methods
  static Future<Map<String, dynamic>> getProductReviews(int productId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    return await _makeGetRequest('/products/$productId/reviews', token: token);
  }

  static Future<Map<String, dynamic>> getUserReviews() async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    return await _makeGetRequest('/reviews/user', token: token);
  }

  static Future<bool> addReview(Map<String, dynamic> reviewData) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/reviews/add', reviewData, token: token);
    return response['success'] ?? false;
  }

  static Future<bool> updateReview(int reviewId, Map<String, dynamic> reviewData) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/reviews/$reviewId', reviewData, token: token);
    return response['success'] ?? false;
  }

  static Future<bool> deleteReview(int reviewId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final response = await _makeRequest('/reviews/$reviewId', null, token: token);
    return response['success'] ?? false;
  }

  // File upload method
  static Future<Map<String, dynamic>> uploadPaymentScreenshot(String filePath, int orderId) async {
    final token = await getToken();
    if (token == null) throw Exception('No token found');

    final request = http.MultipartRequest(
      'POST',
      Uri.parse('$baseUrl/orders/$orderId/upload-payment'),
    );

    request.headers.addAll({
      'Authorization': 'Bearer $token',
    });

    request.files.add(await http.MultipartFile.fromPath(
      'payment_screenshot',
      filePath,
    ));

    try {
      final response = await request.send();
      if (response.statusCode == 200) {
        final responseBody = await response.stream.bytesToString();
        return jsonDecode(responseBody);
      } else {
        throw Exception('Upload failed with status: ${response.statusCode}');
      }
    } catch (e) {
      throw Exception('Upload error: $e');
    }
  }
}
