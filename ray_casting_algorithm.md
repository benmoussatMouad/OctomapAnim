ALGORITHM: UpdateOccupancyGrid_RayCasting
INPUT: 
    - grid: 2D occupancy grid where each cell stores log-odds value L(cell)
    - pointCloud: Set of 2D points from range scanner
    - sensorOrigin: 2D position of the sensor
    - L_occ: Log-odds value for occupied cells (e.g., 0.85)
    - L_free: Log-odds value for free cells (e.g., -0.4)
    - L_min: Lower bound for clamping (e.g., -2.0)
    - L_max: Upper bound for clamping (e.g., 3.5)

OUTPUT: 
    - Updated occupancy grid with probabilistic values

BEGIN
    // Initialize set to track cells already updated as occupied
    occupiedCells = EmptySet()
    
    // Process each point in the point cloud
    FOR each point p in pointCloud DO
        // 1. Mark endpoint as occupied
        endCell = GetCellAtPosition(grid, p)
        occupiedCells.Add(endCell)
        
        // Update endpoint as occupied
        UpdateCellOccupancy(endCell, L_occ, L_min, L_max)
        
        // 2. Perform ray casting from sensor to endpoint
        ray = CastRay(sensorOrigin, p)
        
        // 3. Update cells along the ray as free
        FOR each cell c along ray DO
            // Skip the endpoint cell
            IF c == endCell THEN
                CONTINUE
            END IF
            
            // Only update as free if not already marked occupied in this scan
            IF c NOT IN occupiedCells THEN
                UpdateCellOccupancy(c, L_free, L_min, L_max)
            END IF
        END FOR
    END FOR
END


FUNCTION UpdateCellOccupancy(cell, L_update, L_min, L_max)
    // Apply log-odds update with clamping
    cell.logOdds = cell.logOdds + L_update
    
    // Apply clamping to bound confidence
    cell.logOdds = MAX(MIN(cell.logOdds, L_max), L_min)
END FUNCTION


FUNCTION CastRay(origin, endpoint)
    // Returns list of cells intersected by ray from origin to endpoint
    // Uses 2D Bresenham line algorithm for efficiency
    
    cells = []
    x0, y0 = GridCoordinates(origin)
    x1, y1 = GridCoordinates(endpoint)
    
    // Bresenham's line algorithm (2D version)
    dx = ABS(x1 - x0)
    dy = ABS(y1 - y0)
    sx = IF x0 < x1 THEN 1 ELSE -1
    sy = IF y0 < y1 THEN 1 ELSE -1
    err = dx - dy
    
    x, y = x0, y0
    
    WHILE (x != x1 OR y != y1) DO
        cells.Add(GetCell(x, y))
        
        e2 = 2 * err
        IF e2 > -dy THEN
            err = err - dy
            x = x + sx
        END IF
        IF e2 < dx THEN
            err = err + dx
            y = y + sy
        END IF
    END WHILE
    
    RETURN cells
END FUNCTION


FUNCTION ProbabilityFromLogOdds(logOdds)
    // Convert log-odds to probability if needed for visualization
    RETURN 1.0 / (1.0 + EXP(-logOdds))
END FUNCTION


FUNCTION LogOddsFromProbability(probability)
    // Convert probability to log-odds for initialization
    RETURN LOG(probability / (1.0 - probability))
END FUNCTION


// INITIALIZATION (run once before processing any scans)
FUNCTION InitializeGrid(grid, priorProbability)
    // Initialize all cells with uniform prior (typically 0.5)
    priorLogOdds = LogOddsFromProbability(priorProbability)
    
    FOR each cell in grid DO
        cell.logOdds = priorLogOdds
    END FOR
END FUNCTION
