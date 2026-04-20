import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Paper,
  Chip,
} from '@mui/material';
import { Delete, Add, Folder } from '@mui/icons-material';
import { systemAPI, createGoalData, createNeedData, createConnectionData } from '../services/api';

const SystemDetail = ({ system, onClose }) => {
  const [tabValue, setTabValue] = useState(0);
  const [goals, setGoals] = useState([]);
  const [needs, setNeeds] = useState([]);
  const [connections, setConnections] = useState([]);
  const [allSystems, setAllSystems] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState(''); // 'goal', 'need', 'connection'
  const [formData, setFormData] = useState({});

  // ДОБАВЬТЕ ЭТУ ФУНКЦИЮ - она должна быть внутри компонента
  const getSystemName = systemRef => {
    if (!systemRef) return 'Unknown';

    // Если это объект с именем
    if (typeof systemRef === 'object' && systemRef !== null) {
      return systemRef.name || 'Unknown';
    }

    // Если это ID строкой
    const found = allSystems.find(s => s.id === systemRef);
    return found ? found.name : 'Unknown';
  };

  // ДОБАВЬТЕ ЭТУ ФУНКЦИЮ ДЛЯ ПОЛУЧЕНИЯ ПОДСИСТЕМ
  const getSubsystems = systemId => {
    if (!systemId) return [];
    return allSystems.filter(
      system => system.parent && (system.parent.id === systemId || system.parent === systemId)
    );
  };

  const subsystems = getSubsystems(system.id);

  useEffect(() => {
    if (system) {
      loadSystemData();
      loadAllSystems();
    }
  }, [system]);

  const loadSystemData = async () => {
    try {
      console.log(`🔍 Loading data for system: ${system.id} (${system.name})`);

      // Загружаем цели, потребности и связи ЭТОЙ системы
      const [goalsRes, needsRes, connectionsRes] = await Promise.all([
        systemAPI.getSystemGoals(system.id),
        systemAPI.getSystemNeeds(system.id),
        systemAPI.getSystemConnections(system.id),
      ]);

      // Извлекаем данные
      const goalsData = goalsRes.data.results || goalsRes.data || [];
      const needsData = needsRes.data.results || needsRes.data || [];
      const connectionsData = connectionsRes.data.results || connectionsRes.data || [];

      console.log(`🎯 Goals for system:`, goalsData.length);
      console.log(`📦 Needs for system:`, needsData.length);
      console.log(`🔗 Connections for system:`, connectionsData.length);

      setGoals(goalsData);
      setNeeds(needsData);
      setConnections(connectionsData);
    } catch (error) {
      console.error('Error loading system data:', error);
      setGoals([]);
      setNeeds([]);
      setConnections([]);
    }
  };

  const loadAllSystems = async () => {
    try {
      const response = await systemAPI.getSystems();
      const systemsData = response.data.results || response.data || [];
      setAllSystems(systemsData.filter(s => s.id !== system.id));
    } catch (error) {
      console.error('Error loading systems:', error);
      setAllSystems([]);
    }
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const handleOpenDialog = type => {
    setDialogType(type);
    // Инициализируем formData в зависимости от типа
    switch (type) {
      case 'goal':
        // Устанавливаем текущую систему как владельца цели
        setFormData({
          system: system.id, // Добавляем system
          target_system: '',
          description: '',
          metrics: {},
        });
        break;
      case 'need':
        // Устанавливаем текущую систему как владельца потребности
        setFormData({
          system: system.id, // Добавляем system
          required_system: '',
          description: '',
          metrics: {},
        });
        break;
      case 'subsystems':
        setFormData({ name: '', description: '' });
        break;
      case 'connection':
        setFormData({ target: '', transfer: '', properties: {} });
        break;
      default:
        setFormData({});
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setDialogType('');
    setFormData({});
  };

  const handleSubmit = async () => {
    try {
      console.log('📤 Form data before submit:', formData);
      console.log('=== CREATING ITEM ===');
      console.log('Dialog type:', dialogType);
      console.log('Current system (target):', system.name, system.id);

      switch (dialogType) {
        case 'goal':
          await systemAPI.createGoal({
            system: system.id, // Добавляем system
            target_system: formData.target_system,
            description: formData.description,
            metrics: formData.metrics || {},
          });
          break;
        case 'need':
          await systemAPI.createNeed({
            system: system.id, // Добавляем system
            required_system: formData.required_system,
            description: formData.description,
            metrics: formData.metrics || {},
          });
          break;
        case 'subsystems':
          await systemAPI.createSystem({
            name: formData.name || `Subsystem of ${system.name}`,
            description: formData.description || '',
            parent: system.id, // устанавливаем родителя
          });
          break;
        case 'connection':
          await systemAPI.createConnection({
            source: system.id,
            target: formData.target,
            transfer: formData.transfer,
            properties: formData.properties || {},
          });
          break;
      }

      handleCloseDialog();
      loadSystemData();
      // Также нужно перезагрузить список систем для обновления иерархии
      if (dialogType === 'subsystems') {
        loadAllSystems();
      }
    } catch (error) {
      console.error('Error creating item:', error);
      console.log('📤 Отправляемые данные:', formData);
      // Покажите более детальную информацию об ошибке
      if (error.response) {
        console.error('🔍 Error response:', error.response.data);
        console.error('🔍 Error status:', error.response.status);
      }
    }
  };

  const handleDelete = async (type, id) => {
    if (window.confirm('Are you sure you want to delete this item?')) {
      try {
        switch (type) {
          case 'goal':
            await systemAPI.deleteGoal(id);
            break;
          case 'need':
            await systemAPI.deleteNeed(id);
            break;
          case 'subsystems':
            await systemAPI.deleteNeed(id);
            break;
          case 'connection':
            await systemAPI.deleteConnection(id);
            break;
        }
        loadSystemData();
      } catch (error) {
        console.error('Error deleting item:', error);
      }
    }
  };

  const handleViewSubsystem = subsystem => {
    // Можно открыть модальное окно или перенаправить
    alert(`Viewing subsystem: ${subsystem.name}\nWould open detailed view here.`);
  };

  const renderDialog = () => {
    switch (dialogType) {
      case 'goal':
        return (
          <>
            <FormControl fullWidth margin="dense">
              <InputLabel>Target System</InputLabel>
              <Select
                value={formData.target_system || ''}
                onChange={e => setFormData({ ...formData, target_system: e.target.value })}
                label="Target System"
              >
                {allSystems.map(sys => (
                  <MenuItem key={sys.id} value={sys.id}>
                    {sys.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              margin="dense"
              label="Description"
              fullWidth
              multiline
              rows={3}
              value={formData.description || ''}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
            />
            <TextField
              margin="dense"
              label="Metrics (JSON)"
              fullWidth
              multiline
              rows={2}
              placeholder='{"target": 100, "unit": "items"}'
              value={formData.metrics ? JSON.stringify(formData.metrics) : ''}
              onChange={e => {
                try {
                  const metrics = e.target.value ? JSON.parse(e.target.value) : {};
                  setFormData({ ...formData, metrics });
                } catch (error) {
                  // Ignore JSON parse errors during typing
                }
              }}
            />
          </>
        );

      case 'need':
        return (
          <>
            <FormControl fullWidth margin="dense">
              <InputLabel>Required System</InputLabel>
              <Select
                value={formData.required_system || ''}
                onChange={e => setFormData({ ...formData, required_system: e.target.value })}
                label="Required System"
              >
                {allSystems.map(sys => (
                  <MenuItem key={sys.id} value={sys.id}>
                    {sys.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              margin="dense"
              label="Description"
              fullWidth
              multiline
              rows={3}
              value={formData.description || ''}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
            />
          </>
        );

      case 'connection':
        return (
          <>
            <FormControl fullWidth margin="dense">
              <InputLabel>Target System</InputLabel>
              <Select
                value={formData.target || ''}
                onChange={e => setFormData({ ...formData, target: e.target.value })}
                label="Target System"
              >
                {allSystems.map(sys => (
                  <MenuItem key={sys.id} value={sys.id}>
                    {sys.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth margin="dense">
              <InputLabel>Transfer System</InputLabel>
              <Select
                value={formData.transfer || ''}
                onChange={e => setFormData({ ...formData, transfer: e.target.value })}
                label="Transfer System"
              >
                {allSystems.map(sys => (
                  <MenuItem key={sys.id} value={sys.id}>
                    {sys.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              margin="dense"
              label="Properties (JSON)"
              fullWidth
              multiline
              rows={2}
              placeholder='{"rate": "10/hour", "type": "material"}'
              value={formData.properties ? JSON.stringify(formData.properties) : ''}
              onChange={e => {
                try {
                  const properties = e.target.value ? JSON.parse(e.target.value) : {};
                  setFormData({ ...formData, properties });
                } catch (error) {
                  // Ignore JSON parse errors during typing
                }
              }}
            />
          </>
        );

      case 'subsystems':
        return (
          <>
            <TextField
              margin="dense"
              label="Subsystem Name"
              fullWidth
              value={formData.name || ''}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
            />
            <TextField
              margin="dense"
              label="Description"
              fullWidth
              multiline
              rows={3}
              value={formData.description || ''}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
            />
            <Box sx={{ mt: 2, p: 1.5, backgroundColor: '#e8f5e9', borderRadius: 1 }}>
              <Typography variant="body2" color="success.main">
                ✅ This will be a subsystem of: <strong>{system.name}</strong>
              </Typography>
            </Box>
          </>
        );

      default:
        return null;
    }
  };

  if (!system) return null;

  return (
    <Paper sx={{ p: 2, m: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5">{system.name}</Typography>
        <Button onClick={onClose}>Close</Button>
      </Box>
      <Typography variant="body1" color="textSecondary" sx={{ mb: 3 }}>
        {system.description || 'No description'}
      </Typography>
      {system.parent && (
        <Box sx={{ mb: 2, p: 1, backgroundColor: '#89fa08ff', borderRadius: 1 }}>
          <Typography variant="body2" color="textSecondary">
            Parent System: {getSystemName(system.parent)}
          </Typography>
        </Box>
      )}
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label={`Goals (${goals.length})`} />
          <Tab label={`Needs (${needs.length})`} />
          <Tab label={`Connections (${connections.length})`} />
          <Tab label={`Subsystems (${subsystems.length})`} />
        </Tabs>
      </Box>
      {/* Goals Tab */}
      {tabValue === 0 && (
        <Box sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">Goals</Typography>
            <Button startIcon={<Add />} onClick={() => handleOpenDialog('goal')}>
              Add Goal
            </Button>
          </Box>
          <List>
            {goals.map(goal => (
              <ListItem
                key={goal.id}
                secondaryAction={
                  <IconButton onClick={() => handleDelete('goal', goal.id)}>
                    <Delete />
                  </IconButton>
                }
              >
                <Box sx={{ flex: 1 }}>
                  {' '}
                  {/* Заменяем ListItemText на Box */}
                  <Typography variant="body1" gutterBottom>
                    {goal.description}
                  </Typography>
                  <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                    Target: {goal.target_system?.name || getSystemName(goal.target_system)}
                  </Typography>
                  {/* Добавляем отображение владельца цели для отладки */}
                  <Typography variant="caption" color="textSecondary">
                    Owner: {goal.system?.name || getSystemName(goal.system)}
                  </Typography>
                  {goal.metrics && Object.keys(goal.metrics).length > 0 && (
                    <Box sx={{ mt: 1 }}>
                      {Object.entries(goal.metrics).map(([key, value]) => (
                        <Chip
                          key={key}
                          label={`${key}: ${value}`}
                          size="small"
                          sx={{ mr: 0.5, mb: 0.5 }}
                        />
                      ))}
                    </Box>
                  )}
                </Box>
              </ListItem>
            ))}
            {goals.length === 0 && (
              <ListItem>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1">No goals yet</Typography>
                  <Typography variant="body2" color="textSecondary">
                    Add a goal to define what this system should achieve
                  </Typography>
                </Box>
              </ListItem>
            )}
          </List>
        </Box>
      )}
      {/* Needs Tab */}
      {tabValue === 1 && (
        <Box sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">Needs</Typography>
            <Button startIcon={<Add />} onClick={() => handleOpenDialog('need')}>
              Add Need
            </Button>
          </Box>
          <List>
            {needs.map(need => (
              <ListItem
                key={need.id}
                secondaryAction={
                  <IconButton onClick={() => handleDelete('need', need.id)}>
                    <Delete />
                  </IconButton>
                }
              >
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1" gutterBottom>
                    {need.description}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Required: {getSystemName(need.required_system)}
                  </Typography>
                </Box>
              </ListItem>
            ))}
            {needs.length === 0 && (
              <ListItem>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1">No needs yet</Typography>
                  <Typography variant="body2" color="textSecondary">
                    Add a need to define what this system requires to function
                  </Typography>
                </Box>
              </ListItem>
            )}
          </List>
        </Box>
      )}
      {/* Connections Tab */}
      {tabValue === 2 && (
        <Box sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">Connections</Typography>
            <Button startIcon={<Add />} onClick={() => handleOpenDialog('connection')}>
              Add Connection
            </Button>
          </Box>
          <List>
            {connections.map(connection => (
              <ListItem
                key={connection.id}
                secondaryAction={
                  <IconButton onClick={() => handleDelete('connection', connection.id)}>
                    <Delete />
                  </IconButton>
                }
              >
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1" gutterBottom>
                    {`${getSystemName(connection.target)} ← ${getSystemName(connection.transfer)}`}
                  </Typography>
                  {connection.properties && Object.keys(connection.properties).length > 0 ? (
                    <Box sx={{ mt: 1 }}>
                      {Object.entries(connection.properties).map(([key, value]) => (
                        <Chip
                          key={key}
                          label={`${key}: ${value}`}
                          size="small"
                          sx={{ mr: 0.5, mb: 0.5 }}
                        />
                      ))}
                    </Box>
                  ) : (
                    <Typography variant="body2" color="textSecondary">
                      No properties
                    </Typography>
                  )}
                </Box>
              </ListItem>
            ))}
            {connections.length === 0 && (
              <ListItem>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1">No connections yet</Typography>
                  <Typography variant="body2" color="textSecondary">
                    Add a connection to define how this system interacts with others
                  </Typography>
                </Box>
              </ListItem>
            )}
          </List>
        </Box>
      )}
      {/* Subsystems Tab */}
      {tabValue === 3 && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Subsystems ({subsystems.length})
          </Typography>
          <Button startIcon={<Add />} onClick={() => handleOpenDialog('subsystems')}>
            Add subsystems
          </Button>

          {subsystems.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <Folder sx={{ fontSize: 48, mb: 2, opacity: 0.5 }} />
              <Typography>No subsystems found</Typography>
            </Box>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>
                      <strong>Name</strong>
                    </TableCell>
                    <TableCell>
                      <strong>Description</strong>
                    </TableCell>
                    <TableCell>
                      <strong>Type</strong>
                    </TableCell>
                    <TableCell align="right">
                      <strong>Actions</strong>
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {subsystems.map(subsystem => (
                    <TableRow key={subsystem.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Folder sx={{ mr: 1, color: 'primary.main', fontSize: 20 }} />
                          <Typography variant="body2">{subsystem.name}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="textSecondary">
                          {subsystem.description || 'No description'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label="Subsystem" size="small" color="primary" variant="outlined" />
                      </TableCell>
                      <TableCell align="right">
                        <Button size="small" onClick={() => handleViewSubsystem(subsystem)}>
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}
      {/* Dialog for creating new items */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          Add New {dialogType.charAt(0).toUpperCase() + dialogType.slice(1)}
        </DialogTitle>
        <DialogContent>{renderDialog()}</DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

export default SystemDetail;
