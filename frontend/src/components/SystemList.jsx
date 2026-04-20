import React, { useState, useEffect } from 'react';
import {
  List,
  ListItem,
  ListItemText,
  Button,
  ButtonGroup,
  TextField,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Snackbar,
  Alert,
  CircularProgress,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Paper,
  Box,
  Collapse,
  ListItemIcon,
} from '@mui/material';
import {
  Visibility,
  ExpandMore,
  ExpandLess,
  Folder,
  FolderOpen,
  DragIndicator,
} from '@mui/icons-material';
import SystemDetail from './SystemDetail';
import { systemAPI } from '../services/api';
import SystemVisualization from './SystemVisualization';

const SystemList = () => {
  const [view, setView] = useState('list');
  const [systems, setSystems] = useState([]);
  const [allSystems, setAllSystems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSystem, setSelectedSystem] = useState(null);
  const [open, setOpen] = useState(false);
  const [editingSystem, setEditingSystem] = useState(null);
  const [expandedSystems, setExpandedSystems] = useState({});
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    parent: '',
  });
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  useEffect(() => {
    loadSystems();
    loadAllSystems();
  }, []);

  const loadAllSystems = async () => {
    try {
      const response = await systemAPI.getSystems();
      const systemsData = response.data;
      setAllSystems(systemsData);
    } catch (error) {
      console.error('Error loading all systems:', error);
    }
  };

  const loadSystems = async () => {
    try {
      setLoading(true);
      console.log('🔄 Loading systems...');
      const response = await systemAPI.getSystems();
      console.log('✅ Raw API response:', response);
      console.log('✅ Response data:', response.data);

      // Обрабатываем разные форматы ответа
      let systemsData = response.data;

      // Если это объект с пагинацией (results поле)
      if (systemsData && systemsData.results) {
        systemsData = systemsData.results;
      }
      // Если это объект с данными (data поле)
      else if (systemsData && systemsData.data) {
        systemsData = systemsData.data;
      }
      // Если это уже массив, оставляем как есть
      else if (!Array.isArray(systemsData)) {
        console.warn('⚠️ Unexpected response format, defaulting to empty array');
        systemsData = [];
      }

      console.log('✅ Processed systems data:', systemsData);
      setSystems(systemsData);
    } catch (error) {
      console.error('❌ Error loading systems:', error);
      showSnackbar('Error loading systems', 'error');
      setSystems([]); // Устанавливаем пустой массив при ошибке
      setAllSystems([]);
    } finally {
      setLoading(false);
    }
  };

  // ДОБАВЬТЕ ЭТУ ФУНКЦИЮ ДЛЯ ПОЛУЧЕНИЯ ПОДСИСТЕМ
  const getSubsystems = systemId => {
    if (!systemId) return [];
    return allSystems.filter(
      system => system.parent && (system.parent.id === systemId || system.parent === systemId)
    );
  };

  // ДОБАВЬТЕ ЭТУ ФУНКЦИЮ ДЛЯ РЕКУРСИВНОГО ОТОБРАЖЕНИЯ СИСТЕМ
  const renderSystemItem = (system, level = 0) => {
    const subsystems = getSubsystems(system.id);
    const isExpanded = expandedSystems[system.id] || false;
    const hasSubsystems = subsystems.length > 0;

    return (
      <React.Fragment key={system.id}>
        <ListItem
          sx={{
            pl: level * 4 + 2,
            borderLeft: level > 0 ? '2px solid #e0e0e0' : 'none',
            backgroundColor: level === 0 ? '#f8f9fa' : 'transparent',
            mb: 0.5,
          }}
          secondaryAction={
            <ButtonGroup variant="outlined" size="small">
              <Button onClick={() => handleViewDetails(system)} startIcon={<Visibility />}>
                View
              </Button>
              <Button onClick={() => handleOpen(system)}>Edit</Button>
              <Button onClick={() => handleDelete(system.id)} color="error">
                Delete
              </Button>
            </ButtonGroup>
          }
        >
          <ListItemIcon>
            {hasSubsystems ? (
              isExpanded ? (
                <FolderOpen color="primary" />
              ) : (
                <Folder color="primary" />
              )
            ) : (
              <Folder color="disabled" />
            )}
          </ListItemIcon>
          <Box sx={{ flex: 1, mr: 2 }}>
            {' '}
            {/* Заменяем ListItemText на Box */}
            {/* Primary content */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
              {hasSubsystems && (
                <IconButton
                  size="small"
                  onClick={() => handleToggleExpand(system.id)}
                  sx={{ mr: 1 }}
                >
                  {isExpanded ? <ExpandLess /> : <ExpandMore />}
                </IconButton>
              )}
              <Typography variant="body1" fontWeight="medium">
                {system.name}
              </Typography>
            </Box>
            {/* Secondary content */}
            {system.parent && (
              <Typography variant="caption" color="textSecondary" display="block" sx={{ mb: 0.5 }}>
                📁 Parent: {getSystemName(system.parent)}
              </Typography>
            )}
            <Typography variant="body2" color="textSecondary" sx={{ mb: 0.5 }}>
              {system.description || 'No description'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Typography variant="caption" color="info.main">
                ID: {system.id?.substring(0, 8)}...
              </Typography>
              {hasSubsystems && (
                <Typography variant="caption" color="success.main">
                  📦 {subsystems.length} subsystem(s)
                </Typography>
              )}
            </Box>
          </Box>
        </ListItem>

        {/* ОТОБРАЖЕНИЕ ПОДСИСТЕМ */}
        {hasSubsystems && (
          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
            <List component="div" disablePadding>
              {subsystems.map(subsystem => renderSystemItem(subsystem, level + 1))}
            </List>
          </Collapse>
        )}
      </React.Fragment>
    );
  };

  // ДОБАВЬТЕ ЭТУ ФУНКЦИЮ ДЛЯ ПОЛУЧЕНИЯ КОРНЕВЫХ СИСТЕМ
  const getRootSystems = () => {
    return systems.filter(
      system =>
        !system.parent ||
        (typeof system.parent === 'object' && !system.parent.id) ||
        system.parent === null
    );
  };

  // ДОБАВЬТЕ ЭТУ ФУНКЦИЮ ДЛЯ РАСКРЫТИЯ/СКРЫТИЯ ПОДСИСТЕМ
  const handleToggleExpand = systemId => {
    setExpandedSystems(prev => ({
      ...prev,
      [systemId]: !prev[systemId],
    }));
  };

  const handleOpen = (system = null) => {
    if (system) {
      setEditingSystem(system);
      setFormData({
        name: system.name,
        description: system.description || '',
        parent: system.parent?.id || system.parent || '',
      });
    } else {
      setEditingSystem(null);
      setFormData({
        name: '',
        description: '',
        parent: '',
      });
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setEditingSystem(null);
    setFormData({ name: '', description: '', parent: '' });
  };

  const handleSubmit = async () => {
    try {
      console.log('📤 Submitting form data:', formData);

      // Подготавливаем данные для отправки
      const submitData = {
        name: formData.name,
        description: formData.description,
        parent: formData.parent || null, // Отправляем null если родитель не выбран
      };

      let response;
      if (editingSystem) {
        response = await systemAPI.updateSystem(editingSystem.id, submitData);
        console.log('✅ System updated:', response.data);
        showSnackbar('System updated successfully', 'success');
      } else {
        response = await systemAPI.createSystem(submitData);
        console.log('✅ System created:', response.data);
        showSnackbar('System created successfully', 'success');
      }

      handleClose();
      loadSystems(); // Перезагружаем список
    } catch (error) {
      console.error('❌ Error saving system:', error);
      const errorMessage = error.response?.data
        ? JSON.stringify(error.response.data)
        : error.message;
      showSnackbar(`Error saving system: ${error.message}`, 'error');
    }
  };

  const getSystemName = systemId => {
    if (!systemId) return 'None';

    // Если systemId это объект (как в новом сериализаторе)
    if (typeof systemId === 'object' && systemId !== null) {
      return systemId.name || 'Unknown';
    }

    // Если systemId это строка (ID)
    const system = allSystems.find(s => s.id === systemId);
    return system ? system.name : 'Unknown';
  };

  const handleViewDetails = system => {
    setSelectedSystem(system);
  };

  const handleCloseDetails = () => {
    setSelectedSystem(null);
  };

  const handleDelete = async systemId => {
    if (window.confirm('Are you sure you want to delete this system?')) {
      try {
        await systemAPI.deleteSystem(systemId);
        showSnackbar('System deleted successfully', 'success');
        loadSystems();
      } catch (error) {
        console.error('❌ Error deleting system:', error);
        showSnackbar('Error deleting system', 'error');
      }
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  if (loading) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <CircularProgress />
        <Typography variant="body1" style={{ marginTop: '10px' }}>
          Loading systems...
        </Typography>
      </div>
    );
  }

  const rootSystems = getRootSystems();

  return (
    <div style={{ padding: '20px' }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h5" fontWeight="bold">
            System Management
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {view === 'list' ? 'List view with hierarchy' : 'Drag & drop visualization'}
          </Typography>
        </Box>
        <ButtonGroup variant="outlined">
          <Button
            variant={view === 'list' ? 'contained' : 'outlined'}
            onClick={() => setView('list')}
            startIcon={<Folder />}
          >
            List View
          </Button>
          <Button
            variant={view === 'visualization' ? 'contained' : 'outlined'}
            onClick={() => setView('visualization')}
            startIcon={<DragIndicator />}
          >
            Drag & Drop
          </Button>
        </ButtonGroup>
        
        <Button variant="contained" onClick={() => handleOpen()} startIcon={<Folder />}>
          ➕ Add System
        </Button>
      </Box>
      
      {/* Статистика внизу */}
      {systems.length > 0 && (
        <Box sx={{ mt: 3, p: 2, backgroundColor: '#f5f5f5', borderRadius: 1 }}>
          <Typography variant="subtitle2" color="textSecondary">
            📊 System Statistics
          </Typography>
          <Box sx={{ display: 'flex', gap: 3, mt: 1 }}>
            <Typography variant="body2">
              <strong>Total Systems:</strong> {systems.length}
            </Typography>
            <Typography variant="body2">
              <strong>Root Systems:</strong> {rootSystems.length}
            </Typography>
            <Typography variant="body2">
              <strong>With Subsystems:</strong>{' '}
              {systems.filter(s => getSubsystems(s.id).length > 0).length}
            </Typography>
            <Typography variant="body2">
              <strong>Leaf Systems:</strong>{' '}
              {systems.filter(s => getSubsystems(s.id).length === 0).length}
            </Typography>
          </Box>
        </Box>
      )}
      {/* === ПЕРЕКЛЮЧЕНИЕ МЕЖДУ ВИДАМИ === */}
      {view === 'list' ? (
        <>
          {systems.length === 0 ? (
            <Box
              sx={{
                textAlign: 'center',
                padding: '40px',
                backgroundColor: '#f5f5f5',
                borderRadius: 2,
              }}
            >
              <Folder sx={{ fontSize: 60, color: '#bdbdbd', mb: 2 }} />
              <Typography variant="h6" color="textSecondary">
                No systems found
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 1, mb: 3 }}>
                Create your first system to build the hierarchy
              </Typography>
              <Button variant="contained" onClick={() => handleOpen()} startIcon={<Folder />}>
                Create First System
              </Button>
            </Box>
          ) : (
            <Paper elevation={1} sx={{ borderRadius: 2, overflow: 'hidden', mt: 3 }}>
              <List>{rootSystems.map(system => renderSystemItem(system, 0))}</List>
            </Paper>
          )}
        </>
      ) : (
        <Box sx={{ mt: 3 }}>
          <SystemVisualization />
        </Box>
      )}

      {/* Детальное отображение системы */}
      {selectedSystem && view === 'list' && (
        <Box sx={{ mt: 3 }}>
          <SystemDetail system={selectedSystem} onClose={handleCloseDetails} />
        </Box>
      )}

      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editingSystem ? 'Edit System' : 'Create New System'}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="System Name"
            fullWidth
            variant="outlined"
            value={formData.name}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Description"
            fullWidth
            variant="outlined"
            multiline
            rows={3}
            value={formData.description}
            onChange={e => setFormData({ ...formData, description: e.target.value })}
            sx={{ mb: 2 }}
          />

          <FormControl fullWidth margin="dense">
            <InputLabel>Parent System (Optional)</InputLabel>
            <Select
              value={formData.parent || ''}
              onChange={e => setFormData({ ...formData, parent: e.target.value })}
              label="Parent System (Optional)"
            >
              <MenuItem value="">
                <em>None (Root System)</em>
              </MenuItem>
              {allSystems
                .filter(system => !editingSystem || system.id !== editingSystem.id)
                .map(system => (
                  <MenuItem key={system.id} value={system.id}>
                    {system.name}{' '}
                    {getSubsystems(system.id).length > 0
                      ? `(${getSubsystems(system.id).length} subs)`
                      : ''}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>

          {formData.parent && (
            <Box sx={{ mt: 2, p: 1.5, backgroundColor: '#e8f5e9', borderRadius: 1 }}>
              <Typography variant="body2" color="success.main">
                ✅ This system will be a subsystem of:{' '}
                <strong>{getSystemName(formData.parent)}</strong>
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {editingSystem ? 'Update System' : 'Create System'}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={handleCloseSnackbar}>
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  );
};

export default SystemList;
