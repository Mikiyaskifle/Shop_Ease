import 'package:flutter/material.dart';
import 'package:fluttertoast/fluttertoast.dart';
import '../models/product.dart';
import '../services/api_service.dart';

class WishlistProvider extends ChangeNotifier {
  List<Product> _wishlistItems = [];
  bool _isLoading = false;

  List<Product> get wishlistItems => _wishlistItems;
  bool get isLoading => _isLoading;

  Future<void> init() async {
    await loadWishlist();
  }

  Future<void> loadWishlist() async {
    _isLoading = true;
    notifyListeners();
    
    try {
      final response = await ApiService.getWishlist();
      if (response['success'] == true) {
        _wishlistItems = List<Product>.from(response['data']['wishlist'].map((item) => Product.fromJson(item)));
        notifyListeners();
      }
    } catch (e) {
      print('Error loading wishlist: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> addToWishlist(int productId) async {
    try {
      final response = await ApiService.addToWishlist(productId);
      if (response['success'] == true) {
        // Add to local wishlist (in real app, this would update from API)
        notifyListeners();
        Fluttertoast.showToast(msg: 'Added to wishlist');
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to add to wishlist');
    }
  }

  Future<void> removeFromWishlist(int productId) async {
    try {
      final response = await ApiService.removeFromWishlist(productId);
      if (response['success'] == true) {
        _wishlistItems.removeWhere((item) => item.id == productId);
        notifyListeners();
        Fluttertoast.showToast(msg: 'Removed from wishlist');
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to remove from wishlist');
    }
  }

  Future<void> clearWishlist() async {
    try {
      final response = await ApiService.clearWishlist();
      if (response['success'] == true) {
        _wishlistItems.clear();
        notifyListeners();
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to clear wishlist');
    }
  }

  Future<void> moveToCart(int productId) async {
    try {
      final response = await ApiService.moveToCart(productId);
      if (response['success'] == true) {
        _wishlistItems.removeWhere((item) => item.id == productId);
        notifyListeners();
        Fluttertoast.showToast(msg: 'Moved to cart');
      }
    } catch (e) {
      Fluttertoast.showToast(msg: 'Failed to move to cart');
    }
  }
}
