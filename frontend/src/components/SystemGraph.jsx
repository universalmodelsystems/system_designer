import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Button,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  IconButton,
  Tooltip,
  Slider,
  Switch,
  FormControlLabel,
  Card,
  CardContent,
  Divider,
  Grid,
  CircularProgress,
  Alert,
  TextField,
} from '@mui/material';
import {
  ZoomIn,
  ZoomOut,
  CenterFocusStrong,
  Refresh,
  AccountTree,
  Link as LinkIcon,
  Flag,
  Build,
  Folder,
  ArrowRightAlt,
  SwapHoriz,
} from '@mui/icons-material';
import * as d3 from 'd3';
import { systemAPI } from '../services/api';

const SystemGraph = () => {
  const [systems, setSystems] = useState([]);
  const [goals, setGoals] = useState([]);
  const [needs, setNeeds] = useState([]);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSystem, setSelectedSystem] = useState(null);
  const [selectedConnection, setSelectedConnection] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [showLabels, setShowLabels] = useState(true);
  const [showConnections, setShowConnections] = useState(true);
  const [showGoals, setShowGoals] = useState(true);
  const [showNeeds, setShowNeeds] = useState(true);
  const [showTransferLabels, setShowTransferLabels] = useState(true);
  const [filterLevel, setFilterLevel] = useState('all');
  const [layout, setLayout] = useState('force');
  const [searchTerm, setSearchTerm] = useState('');
  
  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const simulationRef = useRef(null);

  useEffect(() => {
    loadAllData();
    return () => {
      if (simulationRef.current) {
        simulationRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (systems.length > 0 && !loading && !error) {
      renderD3Graph();
    }
  }, [systems, goals, needs, connections, zoomLevel, showLabels, showConnections, showGoals, showNeeds, showTransferLabels, filterLevel, layout, searchTerm]);

  const loadAllData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('🔄 Loading systems for graph...');
      
      const [systemsRes, goalsRes, needsRes, connectionsRes] = await Promise.all([
        systemAPI.getSystems(),
        systemAPI.getAllGoals(),
        systemAPI.getAllNeeds(),
        systemAPI.getAllConnections(),
      ]);

      const systemsData = systemsRes.data.results || systemsRes.data || [];
      const goalsData = goalsRes.data.results || goalsRes.data || [];
      const needsData = needsRes.data.results || needsRes.data || [];
      const connectionsData = connectionsRes.data.results || connectionsRes.data || [];
      
      console.log(`✅ Loaded ${systemsData.length} systems, ${goalsData.length} goals, ${needsData.length} needs, ${connectionsData.length} connections`);
      
      setSystems(systemsData);
      setGoals(goalsData);
      setNeeds(needsData);
      setConnections(connectionsData);
      
    } catch (error) {
      console.error('❌ Error loading graph data:', error);
      setError(`Failed to load graph data: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Получение имени системы по ID
  const getSystemNameById = useCallback((systemId) => {
    if (!systemId) return 'Unknown';
    if (typeof systemId === 'object') {
      return systemId.name || 'Unknown';
    }
    const system = systems.find(s => s.id === systemId);
    return system ? system.name : 'Unknown';
  }, [systems]);

  // Получение системы по ID
  const getSystemById = useCallback((systemId) => {
    if (!systemId) return null;
    if (typeof systemId === 'object') {
      return systemId;
    }
    return systems.find(s => s.id === systemId);
  }, [systems]);

  const getSubsystems = useCallback((systemId) => {
    return systems.filter(s => 
      s.parent && (s.parent.id === systemId || s.parent === systemId)
    );
  }, [systems]);

  const getSystemGoals = useCallback((systemId) => {
    return goals.filter(g => {
      const goalSystemId = typeof g.system === 'object' ? g.system?.id : g.system;
      return goalSystemId === systemId;
    });
  }, [goals]);

  const getSystemNeeds = useCallback((systemId) => {
    return needs.filter(n => {
      const needSystemId = typeof n.system === 'object' ? n.system?.id : n.system;
      return needSystemId === systemId;
    });
  }, [needs]);

  const getSystemConnections = useCallback((systemId) => {
    return connections.filter(conn => {
      const sourceId = typeof conn.source === 'object' ? conn.source?.id : conn.source;
      const targetId = typeof conn.target === 'object' ? conn.target?.id : conn.target;
      return sourceId === systemId || targetId === systemId;
    });
  }, [connections]);

  const getSystemLevel = useCallback((system) => {
    let level = 0;
    let current = system;
    
    while (current?.parent) {
      level++;
      const parentId = typeof current.parent === 'object' ? current.parent.id : current.parent;
      current = systems.find(s => s.id === parentId);
    }
    
    return level;
  }, [systems]);

  const getSystemColor = (level) => {
    const colors = [
      '#1976d2', // Корневые системы
      '#2196f3', // Уровень 1
      '#03a9f4', // Уровень 2
      '#00bcd4', // Уровень 3
      '#009688', // Уровень 4
      '#4caf50', // Уровень 5
      '#8bc34a', // Уровень 6
    ];
    return colors[Math.min(level, colors.length - 1)];
  };

  const getConnectionColor = (connection) => {
    if (connection.transfer) return '#ff9800'; // Оранжевый для transfer связей
    return '#666'; // Серый для обычных связей
  };

  // Фильтрация систем по поисковому запросу
  const getFilteredSystems = useCallback(() => {
    return systems.filter(system => {
      // Фильтр по уровню
      const level = getSystemLevel(system);
      const isLeaf = getSubsystems(system.id).length === 0;
      
      let levelFilter = true;
      switch (filterLevel) {
        case 'root':
          levelFilter = level === 0;
          break;
        case 'leaf':
          levelFilter = isLeaf;
          break;
        default:
          levelFilter = true;
      }
      
      // Фильтр по поисковому запросу
      const searchFilter = searchTerm === '' || 
        system.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        system.description?.toLowerCase().includes(searchTerm.toLowerCase());
      
      return levelFilter && searchFilter;
    });
  }, [systems, filterLevel, searchTerm, getSystemLevel, getSubsystems]);

  const renderD3Graph = () => {
    if (!svgRef.current) return;

    const width = containerRef.current?.clientWidth || 800;
    const height = 600;
    
    // Очищаем SVG
    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height)
      .style('background-color', '#f8f9fa')
      .style('border-radius', '8px');

    // Создаем группу для масштабирования
    const g = svg.append('g')
      .attr('transform', `scale(${zoomLevel}) translate(${width/2}, ${height/2})`);

    // Фильтруем системы
    const filteredSystems = getFilteredSystems();
    const filteredSystemIds = new Set(filteredSystems.map(s => s.id));

    // Подготавливаем узлы
    const nodes = filteredSystems.map(system => ({
      id: system.id,
      name: system.name,
      level: getSystemLevel(system),
      color: getSystemColor(getSystemLevel(system)),
      goals: getSystemGoals(system.id).length,
      needs: getSystemNeeds(system.id).length,
      connections: getSystemConnections(system.id).length,
      radius: 30 + Math.min(getSubsystems(system.id).length * 5, 30),
      system: system,
    }));

    // Подготавливаем связи (только между отфильтрованными системами)
    const links = connections
      .filter(conn => {
        const sourceId = typeof conn.source === 'object' ? conn.source?.id : conn.source;
        const targetId = typeof conn.target === 'object' ? conn.target?.id : conn.target;
        const transferId = typeof conn.transfer === 'object' ? conn.transfer?.id : conn.transfer;
        
        // Показываем связь только если обе системы (source и target) в фильтре
        return filteredSystemIds.has(sourceId) && filteredSystemIds.has(targetId);
      })
      .map(conn => {
        const sourceId = typeof conn.source === 'object' ? conn.source?.id : conn.source;
        const targetId = typeof conn.target === 'object' ? conn.target?.id : conn.target;
        const transferId = typeof conn.transfer === 'object' ? conn.transfer?.id : conn.transfer;
        const transferSystem = getSystemById(transferId);
        
        return {
          id: conn.id,
          source: sourceId,
          target: targetId,
          transfer: transferId,
          transferName: transferSystem?.name || 'Unknown Transfer',
          type: conn.transfer ? 'transfer' : 'connection',
          properties: conn.properties || {},
          connection: conn,
        };
      });

    // Создаем разные типы стрелок
    svg.append('defs').selectAll('marker')
      .data(['arrow-transfer', 'arrow-connection'])
      .enter().append('marker')
      .attr('id', d => d)
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 25)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 8)
      .attr('markerHeight', 8)
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', d => d === 'arrow-transfer' ? '#ff9800' : '#666');

    // Группа для связей
    const linkGroup = g.append('g').attr('class', 'links');
    
    // Рисуем связи
    const link = linkGroup.selectAll('line')
      .data(links)
      .enter().append('line')
      .attr('class', 'link')
      .attr('stroke', d => getConnectionColor(d.connection))
      .attr('stroke-width', d => d.type === 'transfer' ? 3 : 2)
      .attr('stroke-dasharray', d => d.type === 'transfer' ? '5,3' : 'none')
      .attr('marker-end', d => d.type === 'transfer' ? 'url(#arrow-transfer)' : 'url(#arrow-connection)')
      .style('opacity', showConnections ? 0.8 : 0)
      .style('cursor', 'pointer')
      .on('mouseover', function(event, d) {
        d3.select(this)
          .attr('stroke-width', d.type === 'transfer' ? 5 : 3)
          .style('opacity', 1);
        
        // Показываем label
        if (showTransferLabels) {
          const label = g.select(`.link-label-${d.id}`);
          label.style('opacity', 1);
        }
      })
      .on('mouseout', function(event, d) {
        d3.select(this)
          .attr('stroke-width', d.type === 'transfer' ? 3 : 2)
          .style('opacity', 0.8);
        
        if (showTransferLabels) {
          const label = g.select(`.link-label-${d.id}`);
          label.style('opacity', 0.7);
        }
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        setSelectedConnection(d.connection);
        setSelectedSystem(null);
      });

    // Добавляем метки для transfer связей
    if (showTransferLabels) {
      const linkLabels = linkGroup.selectAll('.link-label')
        .data(links.filter(d => d.transfer))
        .enter().append('g')
        .attr('class', d => `link-label-${d.id}`)
        .style('opacity', 0.7);

      // Фон для метки
      linkLabels.append('rect')
        .attr('rx', 3)
        .attr('ry', 3)
        .attr('fill', 'white')
        .attr('stroke', '#ff9800')
        .attr('stroke-width', 1);

      // Текст метки
      linkLabels.append('text')
        .attr('text-anchor', 'middle')
        .attr('dy', '0.3em')
        .attr('fill', '#ff9800')
        .style('font-size', '10px')
        .style('font-family', 'Arial, sans-serif')
        .style('font-weight', 'bold')
        .text(d => {
          const transferName = d.transferName;
          return transferName.length > 15 ? transferName.substring(0, 15) + '...' : transferName;
        });
    }

    // Группа для узлов
    const nodeGroup = g.append('g').attr('class', 'nodes');
    
    // Рисуем узлы
    const node = nodeGroup.selectAll('g')
      .data(nodes)
      .enter().append('g')
      .attr('class', 'node')
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended))
      .on('click', (event, d) => {
        event.stopPropagation();
        handleSystemClick(d.system);
        setSelectedConnection(null);
      });

    // Круг узла
    node.append('circle')
      .attr('r', d => d.radius)
      .attr('fill', d => d.color)
      .attr('stroke', '#fff')
      .attr('stroke-width', 3)
      .style('cursor', 'pointer');

    // Иконка в центре
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.3em')
      .attr('fill', '#fff')
      .style('font-size', '20px')
      .style('font-family', 'Arial, sans-serif')
      .text(d => {
        if (d.level === 0) return '🏠';
        if (d.level === 1) return '📦';
        return '🔧';
      });

    // Метка системы
    if (showLabels) {
      const label = node.append('text')
        .attr('text-anchor', 'middle')
        .attr('dy', d => d.radius + 20)
        .attr('fill', '#333')
        .style('font-size', '12px')
        .style('font-weight', 'bold')
        .style('font-family', 'Arial, sans-serif')
        .style('cursor', 'pointer')
        .text(d => d.name.length > 15 ? d.name.substring(0, 15) + '...' : d.name);

      // Информация о целях/потребностях
      if (showGoals || showNeeds) {
        const infoGroup = node.append('g')
          .attr('transform', d => `translate(0, ${d.radius + 35})`);

        if (showGoals) {
          infoGroup.append('text')
            .attr('text-anchor', 'middle')
            .attr('dy', '0')
            .attr('fill', '#d32f2f')
            .style('font-size', '10px')
            .style('font-family', 'Arial, sans-serif')
            .text(d => d.goals > 0 ? `🎯 ${d.goals}` : '')
            .style('opacity', d => d.goals > 0 ? 1 : 0);
        }

        if (showNeeds) {
          infoGroup.append('text')
            .attr('text-anchor', 'middle')
            .attr('dy', showGoals ? '12px' : '0')
            .attr('fill', '#388e3c')
            .style('font-size', '10px')
            .style('font-family', 'Arial, sans-serif')
            .text(d => d.needs > 0 ? `📦 ${d.needs}` : '')
            .style('opacity', d => d.needs > 0 ? 1 : 0);
        }
      }
    }

    // Создаем симуляцию
    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links)
        .id(d => d.id)
        .distance(d => d.type === 'transfer' ? 150 : 100)
        .strength(0.5))
      .force('charge', d3.forceManyBody()
        .strength(-300))
      .force('center', d3.forceCenter(0, 0))
      .force('collision', d3.forceCollide()
        .radius(d => d.radius + 20))
      .force('x', d3.forceX().strength(0.1))
      .force('y', d3.forceY().strength(0.1));

    simulationRef.current = simulation;

    // Обновляем позиции
    simulation.on('tick', () => {
      // Обновляем линии связей
      link
        .attr('x1', d => {
          const sourceNode = nodes.find(n => n.id === d.source);
          return sourceNode ? sourceNode.x : 0;
        })
        .attr('y1', d => {
          const sourceNode = nodes.find(n => n.id === d.source);
          return sourceNode ? sourceNode.y : 0;
        })
        .attr('x2', d => {
          const targetNode = nodes.find(n => n.id === d.target);
          return targetNode ? targetNode.x : 0;
        })
        .attr('y2', d => {
          const targetNode = nodes.find(n => n.id === d.target);
          return targetNode ? targetNode.y : 0;
        });

      // Обновляем метки связей (позиционируем по центру линии)
      if (showTransferLabels) {
        g.selectAll('.link-label').each(function(d) {
          const sourceNode = nodes.find(n => n.id === d.source);
          const targetNode = nodes.find(n => n.id === d.target);
          
          if (sourceNode && targetNode) {
            const midX = (sourceNode.x + targetNode.x) / 2;
            const midY = (sourceNode.y + targetNode.y) / 2;
            
            const label = d3.select(this);
            const text = label.select('text');
            const bbox = text.node().getBBox();
            
            label.attr('transform', `translate(${midX}, ${midY})`);
            label.select('rect')
              .attr('x', -bbox.width / 2 - 5)
              .attr('y', -bbox.height / 2 - 2)
              .attr('width', bbox.width + 10)
              .attr('height', bbox.height + 4);
          }
        });
      }

      // Обновляем позиции узлов
      node.attr('transform', d => `translate(${d.x}, ${d.y})`);
    });

    // Функции для перетаскивания
    function dragstarted(event, d) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event, d) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event, d) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    // Клик по фону для сброса выбора
    svg.on('click', () => {
      setSelectedSystem(null);
      setSelectedConnection(null);
    });
  };

  const handleSystemClick = (system) => {
    setSelectedSystem(system);
    setSelectedConnection(null);
  };

  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.1, 3));
  };

  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.1, 0.5));
  };

  const handleResetView = () => {
    setZoomLevel(1);
    setSelectedSystem(null);
    setSelectedConnection(null);
  };

  const handleRefresh = () => {
    loadAllData();
  };

  const getSystemStats = () => {
    const totalGoals = goals.length;
    const totalNeeds = needs.length;
    const totalConnections = connections.length;
    const transferConnections = connections.filter(c => c.transfer).length;
    const rootSystems = systems.filter(s => getSystemLevel(s) === 0).length;
    const leafSystems = systems.filter(s => getSubsystems(s.id).length === 0).length;
    
    return { totalGoals, totalNeeds, totalConnections, transferConnections, rootSystems, leafSystems };
  };

  const stats = getSystemStats();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '600px', flexDirection: 'column', gap: 2 }}>
        <CircularProgress />
        <Typography>Loading graph data...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
        <Button variant="contained" onClick={handleRefresh} startIcon={<Refresh />}>
          Retry
        </Button>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Paper sx={{ p: 3, mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h4" fontWeight="bold">
            🔗 System Graph Visualization
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Refresh Data">
              <IconButton onClick={handleRefresh}>
                <Refresh />
              </IconButton>
            </Tooltip>
            <Tooltip title="Zoom In">
              <IconButton onClick={handleZoomIn}>
                <ZoomIn />
              </IconButton>
            </Tooltip>
            <Tooltip title="Zoom Out">
              <IconButton onClick={handleZoomOut}>
                <ZoomOut />
              </IconButton>
            </Tooltip>
            <Tooltip title="Reset View">
              <IconButton onClick={handleResetView}>
                <CenterFocusStrong />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
          Visualizing system connections: source → target with transfer. Drag nodes to rearrange.
        </Typography>

        {/* Поиск */}
        <Box sx={{ mb: 3 }}>
          <TextField
            fullWidth
            placeholder="Search systems by name or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            size="small"
            sx={{ mb: 2 }}
          />
        </Box>

        {/* Статистика */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={2}>
            <Card variant="outlined">
              <CardContent sx={{ textAlign: 'center' }}>
                <AccountTree fontSize="large" color="primary" />
                <Typography variant="h6">{systems.length}</Typography>
                <Typography variant="body2">Systems</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <Card variant="outlined">
              <CardContent sx={{ textAlign: 'center' }}>
                <LinkIcon fontSize="large" color="info" />
                <Typography variant="h6">{stats.totalConnections}</Typography>
                <Typography variant="body2">Connections</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <Card variant="outlined">
              <CardContent sx={{ textAlign: 'center' }}>
                <SwapHoriz fontSize="large" color="warning" />
                <Typography variant="h6">{stats.transferConnections}</Typography>
                <Typography variant="body2">Transfers</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <Card variant="outlined">
              <CardContent sx={{ textAlign: 'center' }}>
                <Flag fontSize="large" color="error" />
                <Typography variant="h6">{stats.totalGoals}</Typography>
                <Typography variant="body2">Goals</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <Card variant="outlined">
              <CardContent sx={{ textAlign: 'center' }}>
                <Build fontSize="large" color="success" />
                <Typography variant="h6">{stats.totalNeeds}</Typography>
                <Typography variant="body2">Needs</Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Контролы */}
        <Paper sx={{ p: 2, mb: 2, backgroundColor: '#f5f5f5' }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Filter Level</InputLabel>
              <Select
                value={filterLevel}
                label="Filter Level"
                onChange={(e) => setFilterLevel(e.target.value)}
              >
                <MenuItem value="all">All Systems</MenuItem>
                <MenuItem value="root">Root Only</MenuItem>
                <MenuItem value="leaf">Leaf Only</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Layout</InputLabel>
              <Select
                value={layout}
                label="Layout"
                onChange={(e) => setLayout(e.target.value)}
              >
                <MenuItem value="force">Force</MenuItem>
                <MenuItem value="hierarchy">Hierarchy</MenuItem>
                <MenuItem value="circular">Circular</MenuItem>
              </Select>
            </FormControl>

            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <FormControlLabel
                control={<Switch checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} />}
                label="Labels"
              />
              <FormControlLabel
                control={<Switch checked={showConnections} onChange={(e) => setShowConnections(e.target.checked)} />}
                label="Connections"
              />
              <FormControlLabel
                control={<Switch checked={showTransferLabels} onChange={(e) => setShowTransferLabels(e.target.checked)} />}
                label="Transfer Labels"
              />
              <FormControlLabel
                control={<Switch checked={showGoals} onChange={(e) => setShowGoals(e.target.checked)} />}
                label="Goals"
              />
              <FormControlLabel
                control={<Switch checked={showNeeds} onChange={(e) => setShowNeeds(e.target.checked)} />}
                label="Needs"
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2">Zoom: {zoomLevel.toFixed(1)}x</Typography>
              <Slider
                value={zoomLevel}
                onChange={(e, value) => setZoomLevel(value)}
                min={0.5}
                max={3}
                step={0.1}
                sx={{ width: 100 }}
              />
            </Box>
          </Box>
        </Paper>

        {/* Легенда */}
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <div style={{ width: 12, height: 12, backgroundColor: '#1976d2', borderRadius: '50%' }} />
            <Typography variant="caption">Root System</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <div style={{ width: 12, height: 12, backgroundColor: '#2196f3', borderRadius: '50%' }} />
            <Typography variant="caption">Child System</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <ArrowRightAlt sx={{ color: '#666', fontSize: 16 }} />
            <Typography variant="caption">Connection</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <ArrowRightAlt sx={{ color: '#ff9800', fontSize: 16 }} />
            <Typography variant="caption">Transfer Connection</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <div style={{ width: 10, height: 10, backgroundColor: '#d32f2f', borderRadius: '50%' }} />
            <Typography variant="caption">🎯 Goals</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <div style={{ width: 10, height: 10, backgroundColor: '#388e3c', borderRadius: '50%' }} />
            <Typography variant="caption">📦 Needs</Typography>
          </Box>
        </Box>
      </Paper>

      {/* Графическая область */}
      <Box ref={containerRef} sx={{ position: 'relative', mb: 3 }}>
        <svg
          ref={svgRef}
          style={{
            width: '100%',
            height: '600px',
            border: '1px solid #ddd',
            borderRadius: '8px',
            backgroundColor: '#f8f9fa',
            cursor: 'default',
          }}
        />
        
        {systems.length === 0 && !loading && (
          <Box sx={{ 
            position: 'absolute', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            flexDirection: 'column',
            gap: 2
          }}>
            <Folder sx={{ fontSize: 60, color: '#bdbdbd' }} />
            <Typography variant="h6" color="textSecondary">
              No systems found
            </Typography>
            <Button variant="contained" onClick={handleRefresh}>
              Refresh Data
            </Button>
          </Box>
        )}
        
        {/* Панель информации о системе */}
        {selectedSystem && (
          <Paper
            sx={{
              position: 'absolute',
              top: 10,
              right: 10,
              width: 350,
              maxHeight: 500,
              overflow: 'auto',
              p: 2,
              boxShadow: 3,
              zIndex: 10,
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="h6">
                {selectedSystem.name}
              </Typography>
              <IconButton size="small" onClick={() => setSelectedSystem(null)}>
                ✕
              </IconButton>
            </Box>
            
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              {selectedSystem.description || 'No description'}
            </Typography>
            
            <Divider sx={{ my: 1 }} />
            
            <Typography variant="subtitle2">System Details:</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1, mb: 2 }}>
              <Chip label={`Level ${getSystemLevel(selectedSystem)}`} size="small" color="primary" variant="outlined" />
              <Chip label={`${getSubsystems(selectedSystem.id).length} subs`} size="small" color="secondary" variant="outlined" />
              <Chip label={`${getSystemGoals(selectedSystem.id).length} goals`} size="small" color="error" variant="outlined" />
              <Chip label={`${getSystemNeeds(selectedSystem.id).length} needs`} size="small" color="success" variant="outlined" />
              <Chip label={`${getSystemConnections(selectedSystem.id).length} connections`} size="small" color="info" variant="outlined" />
            </Box>
            
            {/* Исходящие связи */}
            {connections.filter(c => {
              const sourceId = typeof c.source === 'object' ? c.source?.id : c.source;
              return sourceId === selectedSystem.id;
            }).length > 0 && (
              <>
                <Typography variant="subtitle2" sx={{ mt: 2, color: 'primary.main' }}>
                  Outgoing Connections:
                </Typography>
                <Box sx={{ mt: 1 }}>
                  {connections.filter(c => {
                    const sourceId = typeof c.source === 'object' ? c.source?.id : c.source;
                    return sourceId === selectedSystem.id;
                  }).slice(0, 5).map(conn => {
                    const targetId = typeof conn.target === 'object' ? conn.target?.id : conn.target;
                    const targetName = getSystemNameById(targetId);
                    const transferName = getSystemNameById(conn.transfer);
                    
                    return (
                      <Box key={conn.id} sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                        <ArrowRightAlt sx={{ color: conn.transfer ? '#ff9800' : '#666', mr: 1 }} />
                        <Typography variant="caption">
                          <strong>{targetName}</strong>
                          {conn.transfer && ` via ${transferName}`}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </>
            )}
          </Paper>
        )}
        
        {/* Панель информации о связи */}
        {selectedConnection && (
          <Paper
            sx={{
              position: 'absolute',
              top: 10,
              right: 10,
              width: 350,
              maxHeight: 500,
              overflow: 'auto',
              p: 2,
              boxShadow: 3,
              zIndex: 10,
              backgroundColor: selectedConnection.transfer ? '#fff8e1' : '#fff',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="h6">
                {selectedConnection.transfer ? 'Transfer Connection' : 'Connection'}
              </Typography>
              <IconButton size="small" onClick={() => setSelectedConnection(null)}>
                ✕
              </IconButton>
            </Box>
            
            <Box sx={{ mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Typography variant="body1" fontWeight="bold" sx={{ color: 'primary.main' }}>
                  {getSystemNameById(selectedConnection.source)}
                </Typography>
                <ArrowRightAlt sx={{ mx: 1, color: selectedConnection.transfer ? '#ff9800' : '#666' }} />
                <Typography variant="body1" fontWeight="bold" sx={{ color: 'primary.main' }}>
                  {getSystemNameById(selectedConnection.target)}
                </Typography>
              </Box>
              
              {selectedConnection.transfer && (
                <Box sx={{ display: 'flex', alignItems: 'center', mt: 1, p: 1, backgroundColor: '#fff3e0', borderRadius: 1 }}>
                  <SwapHoriz sx={{ color: '#ff9800', mr: 1 }} />
                  <Typography variant="body2">
                    Transfer: <strong>{getSystemNameById(selectedConnection.transfer)}</strong>
                  </Typography>
                </Box>
              )}
            </Box>
            
            {selectedConnection.properties && Object.keys(selectedConnection.properties).length > 0 && (
              <>
                <Divider sx={{ my: 1 }} />
                <Typography variant="subtitle2">Properties:</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                  {Object.entries(selectedConnection.properties).map(([key, value]) => (
                    <Chip
                      key={key}
                      label={`${key}: ${value}`}
                      size="small"
                      variant="outlined"
                    />
                  ))}
                </Box>
              </>
            )}
            
            <Divider sx={{ my: 2 }} />
            
            <Button
              fullWidth
              variant="outlined"
              size="small"
              onClick={() => {
                const sourceSystem = getSystemById(selectedConnection.source);
                if (sourceSystem) {
                  handleSystemClick(sourceSystem);
                }
              }}
            >
              View Source System
            </Button>
          </Paper>
        )}
      </Box>

      {/* Быстрый список систем */}
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Systems ({systems.length})
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {systems.map(system => {
            const level = getSystemLevel(system);
            const connectionsCount = getSystemConnections(system.id).length;
            return (
              <Chip
                key={system.id}
                icon={<Folder />}
                label={`${system.name} (${connectionsCount})`}
                size="small"
                variant="outlined"
                sx={{
                  borderColor: getSystemColor(level),
                  color: getSystemColor(level),
                  backgroundColor: selectedSystem?.id === system.id ? `${getSystemColor(level)}20` : `${getSystemColor(level)}10`,
                  cursor: 'pointer',
                  '&:hover': {
                    backgroundColor: `${getSystemColor(level)}20`,
                  },
                }}
                onClick={() => handleSystemClick(system)}
              />
            );
          })}
        </Box>
      </Paper>
    </Box>
  );
};

export default SystemGraph;