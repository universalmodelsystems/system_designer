import uuid
from django.db import models
from django.db.models import JSONField


class System(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    
    # Рекурсивная связь для иерархии
    parent = models.ForeignKey(
        'self', 
        on_delete=models.CASCADE, 
        null=True, 
        blank=True, 
        related_name='subsystems'
    )
    
    # Базовые свойства
    properties = JSONField(default=dict, blank=True)
    
    # Денормализованные поля для производительности
    elements_count = models.IntegerField(default=0)
    connections_count = models.IntegerField(default=0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'systems'
        indexes = [
            models.Index(fields=['parent']),
            models.Index(fields=['created_at']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.id})"
    
    def save(self, *args, **kwargs):
        # Обновляем денормализованные поля
        if self.pk:
            self.elements_count = self.subsystems.count()
            self.connections_count = self.source_connections.count() + self.target_connections.count()
        super().save(*args, **kwargs)


class Connection(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, blank=True)
    
    # Графовые связи
    source = models.ForeignKey(
        System, 
        on_delete=models.CASCADE, 
        related_name='source_connections'
    )
    target = models.ForeignKey(
        System, 
        on_delete=models.CASCADE, 
        related_name='target_connections'
    )
    transfer = models.ForeignKey(
        System,
        on_delete=models.CASCADE,
        related_name='transfer_connections'
    )
    
    properties = JSONField(default=dict, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'connections'
        indexes = [
            models.Index(fields=['source', 'target']),
        ]
    
    def __str__(self):
        return f"{self.source.name} → {self.target.name}"


class Goal(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    #Система, к которой добавляются цели
    system = models.ForeignKey(
        System,
        on_delete=models.CASCADE,
        related_name='system_goals',  # Изменено с 'goals' на 'system_goals'
        null=False,  # Убираем null=True
        blank=False
    )

    #Система-элемент, которая является целью для текущей системы
    target_system = models.ForeignKey(
        System, 
        on_delete=models.CASCADE, 
        related_name='targeted_by_goals'  # Изменено с 'goals'
    )
    description = models.TextField()
    metrics = JSONField(default=dict, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'goals'


class Need(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    #Система, к которой добавляются цели
    system = models.ForeignKey(
        System,
        on_delete=models.CASCADE,
        related_name='system_needs',  # Изменено с 'goals' на 'system_needs'
        null=False,
        blank=False
    )

    #Система-элемент, которая является потребностью для текущей системы
    required_system = models.ForeignKey(
        System, 
        on_delete=models.CASCADE, 
        related_name='required_by_needs'  # Изменено с 'needs'
    )
    description = models.TextField()
    metrics = JSONField(default=dict, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'needs'