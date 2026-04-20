from rest_framework import serializers
from .models import System, Connection, Goal, Need

class SystemSerializer(serializers.ModelSerializer):
    class Meta:
        model = System
        fields = '__all__'

    def create(self, validated_data):
        # Обрабатываем parent если он передан как ID
        parent_data = validated_data.pop('parent', None)
        system = System.objects.create(**validated_data)
        
        if parent_data:
            system.parent = parent_data
            system.save()
            
        return system

    def to_representation(self, instance):
        """Включаем информацию о родителе в ответ"""
        data = super().to_representation(instance)
        # Если нужно, можно добавить дополнительную информацию о родителе
        if instance.parent:
            data['parent_name'] = instance.parent.name
        return data

class ConnectionSerializer(serializers.ModelSerializer):
    source_name = serializers.CharField(source='source.name', read_only=True)
    target_name = serializers.CharField(source='target.name', read_only=True)
    transfer_name = serializers.CharField(source='transfer.name', read_only=True)
    
    class Meta:
        model = Connection
        fields = '__all__'

class GoalSerializer(serializers.ModelSerializer):
    system_name = serializers.CharField(source='system.name', read_only=True)
    target_system_name = serializers.CharField(source='target_system.name', read_only=True)
    
    class Meta:
        model = Goal
        fields = '__all__'

class NeedSerializer(serializers.ModelSerializer):
    system_name = serializers.CharField(source='system.name', read_only=True)
    required_system_name = serializers.CharField(source='required_system.name', read_only=True)
    
    class Meta:
        model = Need
        fields = '__all__'