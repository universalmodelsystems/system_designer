from neo4j import GraphDatabase
import os


class GraphQueryService:
    def __init__(self):
        self.uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
        self.user = os.getenv("NEO4J_USER", "neo4j")
        self.password = os.getenv("NEO4J_PASSWORD", "password")
        self.driver = GraphDatabase.driver(self.uri, auth=(self.user, self.password))
    
    def close(self):
        self.driver.close()
    
    @classmethod
    def get_system_hierarchy(cls, system_id):
        """Получить полную иерархию системы"""
        with cls().driver.session() as session:
            result = session.run("""
                MERGE (s:System {id: $system_id})
                WITH s
                MATCH path = (s)-[:CONTAINS*0..10]->(subsystem)
                RETURN collect({
                    id: subsystem.id,
                    name: subsystem.name,
                    level: length(path),
                    parent_id: CASE WHEN length(path) > 0 
                               THEN last(nodes(path)[-2]).id 
                               ELSE null END
                }) as hierarchy
            """, system_id=system_id)
            
            return result.single()["hierarchy"]
    
    @classmethod
    def sync_system_to_neo4j(cls, system_data):
        """Синхронизировать систему из Django в Neo4j"""
        with cls().driver.session() as session:
            session.run("""
                MERGE (s:System {id: $id})
                SET s.name = $name,
                    s.description = $description,
                    s.properties = $properties
                
                // Создаём иерархию
                WITH s
                MATCH (parent:System {id: $parent_id})
                MERGE (parent)-[:CONTAINS]->(s)
            """, **system_data)