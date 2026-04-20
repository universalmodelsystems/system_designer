from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.decorators import action
from django.db import models
from .models import System, Connection, Goal, Need
from .serializers import *

class SystemViewSet(viewsets.ModelViewSet):
    queryset = System.objects.all()
    serializer_class = SystemSerializer
    pagination_class = None  # Отключаем пагинацию временно

    def list(self, request, *args, **kwargs):
        print("📨 GET request for systems list")
        systems = self.get_queryset()
        serializer = self.get_serializer(systems, many=True)
        print(f"✅ Returning {len(serializer.data)} systems")
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        print("📨 Received create request:", request.data)  # Логируем входящие данные
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            print("✅ Data is valid")
            system = serializer.save()
            print(f"✅ System created: {system.name} (ID: {system.id})")
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        else:
            print("❌ Validation errors:", serializer.errors)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'])
    def goals(self, request, pk=None):
        """Get all goals for a specific system"""
        system = self.get_object()
        goals = Goal.objects.filter(system=system)
        serializer = GoalSerializer(goals, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def needs(self, request, pk=None):
        """Get all needs for a specific system"""
        system = self.get_object()
        needs = Need.objects.filter(system=system)
        serializer = NeedSerializer(needs, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def connections(self, request, pk=None):
        """Get all connections for a specific system"""
        system = self.get_object()
        connections = Connection.objects.filter(
            models.Q(source=system) | models.Q(target=system)
        )
        serializer = ConnectionSerializer(connections, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['get'])
    def subsystems(self, request, pk=None):
        """Get all subsystems for a specific system"""
        try:
            system = self.get_object()
            # Получаем все системы, у которых эта система является родителем
            subsystems = System.objects.filter(parent=system)
            serializer = SystemSerializer(subsystems, many=True)
            return Response(serializer.data)
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class ConnectionViewSet(viewsets.ModelViewSet):
    queryset = Connection.objects.all()
    serializer_class = ConnectionSerializer

class GoalViewSet(viewsets.ModelViewSet):
    queryset = Goal.objects.all()
    serializer_class = GoalSerializer

class NeedViewSet(viewsets.ModelViewSet):
    queryset = Need.objects.all()
    serializer_class = NeedSerializer