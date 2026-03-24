import 'package:flutter/material.dart';
import '../services/api_service.dart';

class ReviewProvider extends ChangeNotifier {
  final ApiService _apiService = ApiService();
  
  List<dynamic> _reviews = [];
  bool _isLoading = false;
  String? _errorMessage;

  // Getters
  List<dynamic> get reviews => _reviews;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;
  bool get isEmpty => _reviews.isEmpty;
  bool get isNotEmpty => _reviews.isNotEmpty;

  // Load product reviews
  Future<void> loadProductReviews(int productId, {int page = 1, int limit = 10}) async {
    _setLoading(true);
    _clearError();

    try {
      final response = await _apiService.getProductReviews(productId, page: page, limit: limit);
      
      if (response['success']) {
        final data = response['data'];
        _reviews = data['reviews'] ?? [];
        notifyListeners();
      } else {
        _setError(response['message'] ?? 'Failed to load reviews');
      }
    } catch (e) {
      _setError(e.toString());
    } finally {
      _setLoading(false);
    }
  }

  // Load user's reviews
  Future<void> loadUserReviews({int page = 1, int limit = 10}) async {
    _setLoading(true);
    _clearError();

    try {
      final response = await _apiService.getUserReviews(page: page, limit: limit);
      
      if (response['success']) {
        final data = response['data'];
        _reviews = data['reviews'] ?? [];
        notifyListeners();
      } else {
        _setError(response['message'] ?? 'Failed to load your reviews');
      }
    } catch (e) {
      _setError(e.toString());
    } finally {
      _setLoading(false);
    }
  }

  // Add review
  Future<bool> addReview({
    required int productId,
    required int rating,
    String? comment,
    int? orderId,
  }) async {
    _setLoading(true);
    _clearError();

    try {
      final response = await _apiService.addReview(
        productId: productId,
        rating: rating,
        comment: comment,
        orderId: orderId,
      );
      
      if (response['success']) {
        await loadProductReviews(productId); // Refresh reviews
        _apiService.showToast('Review added successfully!');
        return true;
      } else {
        _setError(response['message'] ?? 'Failed to add review');
        return false;
      }
    } catch (e) {
      _setError(e.toString());
      return false;
    } finally {
      _setLoading(false);
    }
  }

  // Update review
  Future<bool> updateReview(int reviewId, {
    int? rating,
    String? comment,
  }) async {
    _setLoading(true);
    _clearError();

    try {
      final response = await _apiService.updateReview(
        reviewId: reviewId,
        rating: rating,
        comment: comment,
      );
      
      if (response['success']) {
        _apiService.showToast('Review updated successfully!');
        return true;
      } else {
        _setError(response['message'] ?? 'Failed to update review');
        return false;
      }
    } catch (e) {
      _setError(e.toString());
      return false;
    } finally {
      _setLoading(false);
    }
  }

  // Delete review
  Future<bool> deleteReview(int reviewId) async {
    _setLoading(true);
    _clearError();

    try {
      final response = await _apiService.deleteReview(reviewId);
      
      if (response['success']) {
        _reviews.removeWhere((review) => review['id'] == reviewId);
        notifyListeners();
        _apiService.showToast('Review deleted successfully!');
        return true;
      } else {
        _setError(response['message'] ?? 'Failed to delete review');
        return false;
      }
    } catch (e) {
      _setError(e.toString());
      return false;
    } finally {
      _setLoading(false);
    }
  }

  // Calculate average rating
  double get averageRating {
    if (_reviews.isEmpty) return 0.0;
    
    double total = 0.0;
    for (final review in _reviews) {
      total += review['rating'] ?? 0;
    }
    return total / _reviews.length;
  }

  // Get rating distribution
  Map<int, int> get ratingDistribution {
    final distribution = <int, int>{1: 0, 2: 0, 3: 0, 4: 0, 5: 0};
    
    for (final review in _reviews) {
      final rating = review['rating'] ?? 0;
      if (rating >= 1 && rating <= 5) {
        distribution[rating] = (distribution[rating] ?? 0) + 1;
      }
    }
    
    return distribution;
  }

  // Get review by ID
  dynamic getReviewById(int reviewId) {
    try {
      return _reviews.firstWhere((review) => review['id'] == reviewId);
    } catch (e) {
      return null;
    }
  }

  // Clear reviews
  void clearReviews() {
    _reviews.clear();
    notifyListeners();
  }

  // Private helper methods
  void _setLoading(bool loading) {
    _isLoading = loading;
    notifyListeners();
  }

  void _setError(String error) {
    _errorMessage = error;
    _apiService.showToast(error, isError: true);
    notifyListeners();
  }

  void _clearError() {
    _errorMessage = null;
    notifyListeners();
  }
}
