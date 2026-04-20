import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Chip,
  Tooltip,
  Zoom,
  CircularProgress,
} from '@mui/material';
import {
  Folder,
  DragIndicator,
  Add,
  ExpandMore,
  ExpandLess,
  Delete,
  Edit,
} from '@mui/icons-material';
import { useDrag, useDrop, DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { systemAPI } from '../services/api';

// Компонент для перетаскиваемой системы
const DraggableSystem = ({ system, onViewDetails, onEdit, onDelete, level = 0 }) => {
  const [expanded, setExpanded] = useState(false);
  const [subsystems, setSubsystems] = useState([]);
  const [loading, setLoading] = useState(false);

  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'SYSTEM',
    item: { id: system.id, name: system.name, currentParent: system.parent?.id || system.parent },
    collect: (monitor) => ({
      isDragging: !!monitor.isDragging(),
    }),
  }), [system]);

  const [{ canDrop, isOver }, drop] = useDrop(() => ({
    accept: 'SYSTEM',
    drop: (item) => handleDrop(item),
    canDrop: (item) => item.id !== system.id && !isDescendant(system.id, item.id),
    collect: (monitor) => ({
      isOver: !!monitor.isOver(),
      canDrop: !!monitor.canDrop(),
    }),
  }), [system, subsystems]);

  // Проверяем, является ли система потомком
  const isDescendant = useCallback((parentId, childId) => {
    if (childId === parentId) return false;
    
    // Рекурсивно проверяем всех потомков
    const checkDescendants = (sysId, targetId) => {
      const children = subsystems.filter(s => 
        s.parent?.id === sysId || s.parent === sysId
      );
      
      for (const child of children) {
        if (child.id === targetId || checkDescendants(child.id, targetId)) {
          return true;
        }
      }
      return false;
    };
    
    return checkDescendants(parentId, childId);
  }, [subsystems]);

  const loadSubsystems = async () => {
    if (loading) return;
    
    setLoading(true);
    try {
      const response = await systemAPI.getSystems();
      const allSystems = response.data.results || response.data || [];
      
      // Фильтруем подсистемы текущей системы
      const children = allSystems.filter(s => 
        s.parent && (s.parent.id === system.id || s.parent === system.id)
      );
      setSubsystems(children);
    } catch (error) {
      console.error('Error loading subsystems:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = async (item) => {
    if (item.id === system.id) return;
    
    try {
      console.log(`Moving system ${item.id} to parent ${system.id}`);
      
      // Обновляем родителя системы
      await systemAPI.updateSystem(item.id, {
        ...item,
        parent: system.id,
      });
      
      // Перезагружаем данные
      loadSubsystems();
      
      // Можно добавить callback для обновления родительского компонента
      if (window.onSystemMoved) {
        window.onSystemMoved(item.id, system.id);
      }
      
    } catch (error) {
      console.error('Error moving system:', error);
      alert('Error moving system. Please try again.');
    }
  };

  const handleToggleExpand = () => {
    if (!expanded && subsystems.length === 0) {
      loadSubsystems();
    }
    setExpanded(!expanded);
  };

  const isDropActive = canDrop && isOver;

  return (
    <Box
      ref={(node) => drag(drop(node))}
      sx={{
        position: 'relative',
        opacity: isDragging ? 0.5 : 1,
        transform: isDragging ? 'scale(0.95)' : 'scale(1)',
        transition: 'all 0.2s ease',
        mb: 1,
        ml: level * 3,
      }}
    >
      {/* Индикатор зоны drop */}
      {isDropActive && (
        <Box
          sx={{
            position: 'absolute',
            top: -4,
            left: -4,
            right: -4,
            bottom: -4,
            border: '2px dashed #1976d2',
            borderRadius: 1,
            backgroundColor: 'rgba(25, 118, 210, 0.05)',
            zIndex: 1,
          }}
        />
      )}
      
      <Paper
        elevation={isDropActive ? 3 : 1}
        sx={{
          p: 2,
          backgroundColor: isDropActive ? '#e3f2fd' : '#fff',
          border: isDropActive ? '1px solid #1976d2' : '1px solid #e0e0e0',
          borderRadius: 1,
          position: 'relative',
          zIndex: 2,
          cursor: 'move',
          '&:hover': {
            boxShadow: 3,
            borderColor: '#90caf9',
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DragIndicator 
              sx={{ 
                color: '#757575',
                cursor: 'grab',
                '&:active': { cursor: 'grabbing' }
              }} 
            />
            <Folder color="primary" />
            <Box>
              <Typography variant="subtitle1" fontWeight="medium">
                {system.name}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {system.description || 'No description'}
              </Typography>
            </Box>
          </Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {subsystems.length > 0 && (
              <Tooltip title={expanded ? "Collapse" : "Expand"}>
                <IconButton size="small" onClick={handleToggleExpand}>
                  {expanded ? <ExpandLess /> : <ExpandMore />}
                </IconButton>
              </Tooltip>
            )}
            
            {loading && <CircularProgress size={20} />}
            
            <Chip 
              label={`${subsystems.length} subs`} 
              size="small" 
              variant="outlined" 
            />
            
            <Tooltip title="View Details">
              <IconButton size="small" onClick={() => onViewDetails(system)}>
                <DragIndicator />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Edit">
              <IconButton size="small" onClick={() => onEdit(system)}>
                <Edit />
              </IconButton>
            </Tooltip>
            
            <Tooltip title="Delete">
              <IconButton size="small" onClick={() => onDelete(system.id)} color="error">
                <Delete />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        
        {/* Отображение подсистем */}
        {expanded && subsystems.length > 0 && (
          <Box sx={{ mt: 2, pl: 2, borderLeft: '2px solid #e0e0e0' }}>
            {subsystems.map((subsystem) => (
              <DraggableSystem
                key={subsystem.id}
                system={subsystem}
                onViewDetails={onViewDetails}
                onEdit={onEdit}
                onDelete={onDelete}
                level={level + 1}
              />
            ))}
          </Box>
        )}
        
        {/* Сообщение при пустых подсистемах */}
        {expanded && subsystems.length === 0 && !loading && (
          <Box sx={{ mt: 2, pl: 2, textAlign: 'center', color: 'text.secondary' }}>
            <Typography variant="caption">
              Drop systems here to create hierarchy
            </Typography>
          </Box>
        )}
      </Paper>
    </Box>
  );
};

// Зона для создания корневых систем
const DropZone = ({ onDrop }) => {
  const [{ canDrop, isOver }, drop] = useDrop(() => ({
    accept: 'SYSTEM',
    drop: (item) => {
      if (onDrop) onDrop(item);
      return { name: 'RootZone' };
    },
    collect: (monitor) => ({
      isOver: !!monitor.isOver(),
      canDrop: !!monitor.canDrop(),
    }),
  }), [onDrop]);

  const isActive = canDrop && isOver;

  return (
    <Box
      ref={drop}
      sx={{
        p: 4,
        border: isActive ? '2px dashed #1976d2' : '2px dashed #bdbdbd',
        borderRadius: 2,
        backgroundColor: isActive ? 'rgba(25, 118, 210, 0.05)' : 'rgba(0, 0, 0, 0.02)',
        textAlign: 'center',
        transition: 'all 0.3s ease',
        mb: 3,
        minHeight: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Typography 
        variant="h6" 
        color={isActive ? "primary.main" : "text.secondary"}
        sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
      >
        <DragIndicator />
        {isActive ? 'Drop here to make root system' : 'Drag systems here to make them root'}
      </Typography>
    </Box>
  );
};

// Основной компонент визуализации
const SystemVisualization = () => {
  const [systems, setSystems] = useState([]);
  const [rootSystems, setRootSystems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSystem, setSelectedSystem] = useState(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [viewMode, setViewMode] = useState('hierarchy'); // 'hierarchy' или 'graph'

  useEffect(() => {
    loadSystems();
    
    // Глобальный callback для обновления при перемещении систем
    window.onSystemMoved = (systemId, newParentId) => {
      console.log(`System ${systemId} moved to parent ${newParentId}`);
      loadSystems();
    };
    
    return () => {
      delete window.onSystemMoved;
    };
  }, []);

  const loadSystems = async () => {
    try {
      setLoading(true);
      const response = await systemAPI.getSystems();
      const systemsData = response.data.results || response.data || [];
      
      setSystems(systemsData);
      
      // Находим корневые системы (без родителя)
      const roots = systemsData.filter(system => 
        !system.parent || system.parent === null || system.parent === ''
      );
      setRootSystems(roots);
      
    } catch (error) {
      console.error('Error loading systems:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMakeRoot = async (item) => {
    try {
      await systemAPI.updateSystem(item.id, {
        ...item,
        parent: null,
      });
      loadSystems();
    } catch (error) {
      console.error('Error making system root:', error);
    }
  };

  const handleViewDetails = (system) => {
    setSelectedSystem(system);
  };

  const handleEdit = (system) => {
    setFormData({
      name: system.name,
      description: system.description || '',
    });
    setSelectedSystem(system);
    setEditDialogOpen(true);
  };

  const handleDelete = async (systemId) => {
    if (window.confirm('Are you sure you want to delete this system and all its subsystems?')) {
      try {
        await systemAPI.deleteSystem(systemId);
        loadSystems();
      } catch (error) {
        console.error('Error deleting system:', error);
        alert('Error deleting system. Please try again.');
      }
    }
  };

  const handleEditSubmit = async () => {
    if (!selectedSystem) return;
    
    try {
      await systemAPI.updateSystem(selectedSystem.id, {
        ...selectedSystem,
        name: formData.name,
        description: formData.description,
      });
      setEditDialogOpen(false);
      loadSystems();
    } catch (error) {
      console.error('Error updating system:', error);
    }
  };

  const handleCreateSystem = async () => {
    try {
      await systemAPI.createSystem({
        name: `New System ${Date.now()}`,
        description: 'Created from visualization',
        properties: {},
      });
      loadSystems();
    } catch (error) {
      console.error('Error creating system:', error);
    }
  };

  return (
    <DndProvider backend={HTML5Backend}>
      <Box sx={{ p: 3 }}>
        {/* Заголовок и управление */}
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          mb: 3 
        }}>
          <Box>
            <Typography variant="h4" fontWeight="bold">
              System Hierarchy Visualization
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Drag and drop systems to build hierarchy. Total: {systems.length} systems
            </Typography>
          </Box>
          
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button
              variant={viewMode === 'hierarchy' ? 'contained' : 'outlined'}
              onClick={() => setViewMode('hierarchy')}
            >
              Hierarchy View
            </Button>
            <Button
              variant={viewMode === 'graph' ? 'contained' : 'outlined'}
              onClick={() => setViewMode('graph')}
            >
              Graph View
            </Button>
            <Button 
              variant="contained" 
              startIcon={<Add />}
              onClick={handleCreateSystem}
            >
              Add System
            </Button>
          </Box>
        </Box>

        {/* Инструкция */}
        <Paper sx={{ p: 2, mb: 3, backgroundColor: '#e3f2fd' }}>
          <Typography variant="body2">
            <strong>How to use:</strong> Drag systems onto other systems to create hierarchy. 
            Drag to the drop zone to make a system root. Click icons to view details, edit, or delete.
          </Typography>
        </Paper>

        {/* Зона для корневых систем */}
        <DropZone onDrop={handleMakeRoot} />

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {/* Отображение корневых систем */}
            <Box sx={{ mb: 4 }}>
              <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Folder />
                Root Systems ({rootSystems.length})
              </Typography>
              
              {rootSystems.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center' }}>
                  <Typography color="textSecondary">
                    No root systems found. Create a system or drag one to the drop zone above.
                  </Typography>
                </Paper>
              ) : (
                rootSystems.map((system) => (
                  <DraggableSystem
                    key={system.id}
                    system={system}
                    onViewDetails={handleViewDetails}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </Box>

            {/* Все системы (для справки) */}
            <Box>
              <Typography variant="h6" sx={{ mb: 2 }}>
                All Systems ({systems.length})
              </Typography>
              <Paper 
                variant="outlined" 
                sx={{ 
                  p: 2, 
                  maxHeight: 300, 
                  overflow: 'auto',
                  backgroundColor: '#fafafa'
                }}
              >
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {systems.map((system) => (
                    <Chip
                      key={system.id}
                      label={system.name}
                      icon={<Folder />}
                      variant="outlined"
                      size="small"
                      sx={{ cursor: 'pointer' }}
                      onClick={() => handleViewDetails(system)}
                    />
                  ))}
                </Box>
              </Paper>
            </Box>
          </>
        )}

        {/* Диалог редактирования */}
        <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)}>
          <DialogTitle>Edit System</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              margin="dense"
              label="System Name"
              fullWidth
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            <TextField
              margin="dense"
              label="Description"
              fullWidth
              multiline
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleEditSubmit} variant="contained">Save</Button>
          </DialogActions>
        </Dialog>
      </Box>
    </DndProvider>
  );
};

export default SystemVisualization;