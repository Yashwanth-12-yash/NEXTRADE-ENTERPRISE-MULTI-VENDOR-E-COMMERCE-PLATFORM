from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.analytics.views import AdminAnalyticsViewSet

router = DefaultRouter()
router.register("", AdminAnalyticsViewSet, basename="analytics")
urlpatterns = [path("", include(router.urls))]
