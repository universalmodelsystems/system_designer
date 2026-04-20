# backend/system_designer/urls.py
from django.contrib import admin
from django.urls import path, include
from rest_framework import routers
from django_app import views

router = routers.DefaultRouter()
router.register(r'systems', views.SystemViewSet)
router.register(r'connections', views.ConnectionViewSet)
router.register(r'goals', views.GoalViewSet)
router.register(r'needs', views.NeedViewSet)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include(router.urls)),
]