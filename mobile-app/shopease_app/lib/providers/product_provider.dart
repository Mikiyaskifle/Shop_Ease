import 'package:flutter/material.dart';
import '../models/product.dart';
import '../models/category.dart';
import '../services/api_service.dart';

class ProductProvider extends ChangeNotifier {
  List<Product> _products = [];
  List<Product> _categories = [];
  List<Product> _popularProducts = [];
  List<Product> _searchResults = [];
  bool _isLoading = false;
  bool _isSearching = false;

  List<Product> get products => _products;
  List<Product> get categories => _categories;
  List<Product> get popularProducts => _popularProducts;
  List<Product> get searchResults => _searchResults;
  bool get isLoading => _isLoading;
  bool get isSearching => _isSearching;

  Future<void> init() async {
    await loadProducts();
    await loadCategories();
    await getPopularProducts();
  }

  Future<void> loadProducts() async {
    print('🔍 PRODUCT PROVIDER: Starting to load products...');
    _isLoading = true;
    notifyListeners();
    
    try {
      print('🔍 PRODUCT PROVIDER: Calling ApiService.getProducts()');
      final response = await ApiService.getProducts();
      print('🔍 PRODUCT PROVIDER: Response received: $response');
      
      if (response['success']) {
        _products = (response['data']['products'] as List<dynamic>?)
                ?.map((product) => Product.fromJson(product))
                .toList() ?? [];
        print('🔍 PRODUCT PROVIDER: Products loaded successfully. Count: ${_products.length}');
        notifyListeners();
      } else {
        print('🔍 PRODUCT PROVIDER: Failed to load products. Response: $response');
      }
    } catch (e) {
      print('🔍 PRODUCT PROVIDER: Error loading products: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> loadCategories() async {
    try {
      final response = await ApiService.getCategories();
      if (response['success']) {
        _categories = (response['data']['categories'] as List<dynamic>?)
                ?.map((category) => Product.fromJson(category))
                .toList() ?? [];
        notifyListeners();
      }
    } catch (e) {
      print('Error loading categories: $e');
    }
  }

  Future<void> getPopularProducts() async {
    try {
      final response = await ApiService.getPopularProducts();
      if (response['success']) {
        _popularProducts = (response['data']['popular_products'] as List<dynamic>?)
                ?.map((product) => Product.fromJson(product))
                .toList() ?? [];
        notifyListeners();
      }
    } catch (e) {
      print('Error loading popular products: $e');
    }
  }

  Future<void> searchProducts(String query) async {
    if (query.isEmpty) {
      _searchResults = [];
      _isSearching = false;
      notifyListeners();
      return;
    }

    _isSearching = true;
    notifyListeners();
    
    try {
      final response = await ApiService.searchProducts(query);
      if (response['success']) {
        _searchResults = (response['data']['products'] as List<dynamic>?)
                ?.map((product) => Product.fromJson(product))
                .toList() ?? [];
        notifyListeners();
      }
    } catch (e) {
      print('Error searching products: $e');
    } finally {
      _isSearching = false;
      notifyListeners();
    }
  }
}
