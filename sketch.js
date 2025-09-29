let grid = [];
let gridRows = 30;
let gridCols = 40;
let boxSize = 20;
let canvasWidth = gridCols * boxSize;
let canvasHeight = gridRows * boxSize;

let isDragging = false;
let dragStart = { x: 0, y: 0 };
let dragCurrent = { x: 0, y: 0 };
let viewcone = null;

// Display mode: true = show probabilities and colors, false = outline only
let showProbabilities = true;

// Points system for ray casting
let points = [];
let pointCloudData = [];
let selectedImage = null;
let placedImages = [];
let waitingForPlacement = false;

// Ray casting parameters
let L_occ = 0.85;   // Log-odds for occupied cells
let L_free = -0.4;  // Log-odds for free cells
let L_min = -2.0;   // Lower bound for clamping
let L_max = 3.5;    // Upper bound for clamping

// Animation system
let rayAnimations = [];
let animationDuration = 1000; // milliseconds

function setup() {
  let canvas = createCanvas(canvasWidth, canvasHeight);
  canvas.parent('canvas-container');

  // Initialize grid with probability 0.5 for all boxes
  initializeGrid();

  // Load point cloud data
  loadPointCloudData();
}

function draw() {
  background(240);

  // Update image alpha for fade effect
  updateImageAlpha();

  // Draw grid
  drawGrid();

  // Draw placed images
  drawPlacedImages();

  // Draw points
  drawPoints();

  // Draw animated rays
  drawRayAnimations();

  // Draw viewcone if dragging
  if (isDragging && viewcone) {
    drawViewcone();
  }
}

function initializeGrid() {
  grid = [];
  for (let row = 0; row < gridRows; row++) {
    grid[row] = [];
    for (let col = 0; col < gridCols; col++) {
      grid[row][col] = {
        x: col * boxSize,
        y: row * boxSize,
        centerX: col * boxSize + boxSize / 2,
        centerY: row * boxSize + boxSize / 2,
        probability: 0.5,
        logOdds: logOddsFromProbability(0.5),
        row: row,
        col: col
      };
    }
  }
}

function loadPointCloudData() {
  // Try to load the CSV file using loadStrings to handle comments
  loadStrings('scripts/point_cloud.csv', function(lines) {
    pointCloudData = [];
    let headerFound = false;

    for (let line of lines) {
      // Skip empty lines and comments
      if (line.trim() === '' || line.startsWith('#')) {
        continue;
      }

      // Skip header line
      if (!headerFound && line.includes('point_id')) {
        headerFound = true;
        continue;
      }

      // Parse data lines
      if (headerFound) {
        let parts = line.split(',');
        if (parts.length >= 3) {
          let x = parseFloat(parts[1].trim()); // x_pixels column
          let y = parseFloat(parts[2].trim()); // y_pixels column
          if (!isNaN(x) && !isNaN(y)) {
            pointCloudData.push({ x: x, y: y });
          }
        }
      }
    }
    console.log(`Loaded ${pointCloudData.length} points from CSV`);
  }, function(error) {
    console.error('Failed to load CSV:', error);
    // Fallback to manual data if CSV fails
    loadFallbackData();
  });
}

function loadFallbackData() {
  console.log('Using fallback point data');
  pointCloudData = [
    {x: 189.21, y: 595.24}, {x: 170.41, y: 575.81}, {x: 169.15, y: 547.37},
    {x: 184.33, y: 525.56}, {x: 155.5, y: 523.35}, {x: 174.97, y: 501.42}
  ];
}

function selectPlantImage() {
  console.log('selectPlantImage called');
  console.log('pointCloudData length:', pointCloudData.length);

  if (pointCloudData.length === 0) {
    console.warn('CSV data not loaded yet. Please wait a moment and try again.');
    return;
  }

  selectedImage = {
    src: 'media/plant.png',
    originalWidth: 703,
    originalHeight: 633,
    points: pointCloudData
  };
  waitingForPlacement = true;
  console.log('Plant image selected. Click on canvas to place.');
  console.log('waitingForPlacement:', waitingForPlacement);
}

function drawPoints() {
  fill(255, 0, 0);
  noStroke();
  for (let point of points) {
    ellipse(point.x, point.y, 4, 4);
  }
}

function drawPlacedImages() {
  for (let i = 0; i < placedImages.length; i++) {
    let placedImg = placedImages[i];

    if (placedImg.img && placedImg.alpha > 0) {
      push();
      tint(255, placedImg.alpha);
      image(placedImg.img, placedImg.x, placedImg.y, placedImg.width, placedImg.height);
      pop();
    }
  }
}

function drawGrid() {
  stroke(255);
  strokeWeight(1);

  for (let row = 0; row < gridRows; row++) {
    for (let col = 0; col < gridCols; col++) {
      let box = grid[row][col];

      if (showProbabilities) {
        // Mode 1: Show probabilities and colors
        // Color based on probability ranges
        if (box.probability < 0.3) {
          // Transparent background
          noFill();
        } else if (box.probability >= 0.3 && box.probability < 0.7) {
          // Faint gray color
          fill(220);
        } else {
          // Green color for probability >= 0.7
          fill(0, 200, 0);
        }

        rect(box.x, box.y, boxSize, boxSize);

        // Show probability value with appropriate text color
        if (box.probability < 0.3) {
          fill(0); // Dark text on transparent background
        } else if (box.probability >= 0.3 && box.probability < 0.7) {
          fill(0); // Dark text on light gray background
        } else {
          fill(255); // White text on green background
        }
        textAlign(CENTER, CENTER);
        textSize(8);
        text(box.probability.toFixed(1), box.centerX, box.centerY);
      } else {
        // Mode 2: Outline only, no fill, no text
        noFill();
        rect(box.x, box.y, boxSize, boxSize);
      }
    }
  }
}

function drawViewcone() {
  if (!viewcone) return;

  // Draw viewcone triangle
  fill(255, 0, 0, 100);
  stroke(255, 0, 0);
  strokeWeight(2);

  triangle(
    viewcone.apex.x, viewcone.apex.y,
    viewcone.left.x, viewcone.left.y,
    viewcone.right.x, viewcone.right.y
  );
}

function mousePressed() {
  console.log('mousePressed called at:', mouseX, mouseY);
  console.log('waitingForPlacement:', waitingForPlacement);
  console.log('selectedImage:', selectedImage);

  if (mouseX >= 0 && mouseX < canvasWidth && mouseY >= 0 && mouseY < canvasHeight) {
    if (waitingForPlacement && selectedImage) {
      console.log('Placing image at:', mouseX, mouseY);
      placeImage(mouseX, mouseY);
      waitingForPlacement = false;
    } else {
      console.log('Starting drag');
      isDragging = true;
      dragStart.x = mouseX;
      dragStart.y = mouseY;
      dragCurrent.x = mouseX;
      dragCurrent.y = mouseY;
    }
  }
}

function mouseDragged() {
  if (isDragging) {
    dragCurrent.x = mouseX;
    dragCurrent.y = mouseY;

    // Calculate viewcone
    calculateViewcone();

    // Update probabilities in real-time during dragging
    if (viewcone) {
      updateProbabilities();
    }
  }
}

function mouseReleased() {
  if (isDragging) {
    isDragging = false;

    // Update probabilities for boxes in viewcone
    if (viewcone) {
      updateProbabilities();
    }

    viewcone = null;
  }
}

function calculateViewcone() {
  let dragVector = {
    x: dragCurrent.x - dragStart.x,
    y: dragCurrent.y - dragStart.y
  };

  let dragLength = Math.sqrt(dragVector.x * dragVector.x + dragVector.y * dragVector.y);

  if (dragLength < 10) {
    viewcone = null;
    return;
  }

  // Normalize direction vector
  let direction = {
    x: dragVector.x / dragLength,
    y: dragVector.y / dragLength
  };

  // Cone parameters
  let coneLength = Math.min(dragLength * 2, 200);
  let coneAngle = Math.PI / 6; // 30 degrees each side (60 degrees total)

  // Calculate cone end point
  let coneEnd = {
    x: dragStart.x + direction.x * coneLength,
    y: dragStart.y + direction.y * coneLength
  };

  // Calculate perpendicular vector for cone width
  let perpendicular = {
    x: -direction.y,
    y: direction.x
  };

  // Calculate cone width at the end
  let coneWidth = coneLength * Math.tan(coneAngle);

  // Calculate triangle points
  viewcone = {
    apex: { x: dragStart.x, y: dragStart.y },
    left: {
      x: coneEnd.x + perpendicular.x * coneWidth,
      y: coneEnd.y + perpendicular.y * coneWidth
    },
    right: {
      x: coneEnd.x - perpendicular.x * coneWidth,
      y: coneEnd.y - perpendicular.y * coneWidth
    }
  };
}

function updateProbabilities() {
  if (!viewcone) return;

  // Find points inside viewcone
  let pointsInViewcone = [];
  for (let point of points) {
    if (pointInTriangle(point, viewcone.apex, viewcone.left, viewcone.right)) {
      pointsInViewcone.push(point);
    }
  }

  // Apply ray casting algorithm for each point in viewcone
  updateOccupancyGrid(pointsInViewcone, viewcone.apex);
}

function updateOccupancyGrid(pointCloud, sensorOrigin) {
  let occupiedCells = new Set();

  for (let point of pointCloud) {
    // 1. Mark endpoint as occupied
    let endRow = Math.floor(point.y / boxSize);
    let endCol = Math.floor(point.x / boxSize);

    if (endRow >= 0 && endRow < gridRows && endCol >= 0 && endCol < gridCols) {
      let endCell = grid[endRow][endCol];
      let cellKey = `${endRow},${endCol}`;
      occupiedCells.add(cellKey);

      // Update endpoint as occupied
      updateCellOccupancy(endCell, L_occ);

      // Add ray animation
      rayAnimations.push({
        origin: { x: sensorOrigin.x, y: sensorOrigin.y },
        endpoint: { x: point.x, y: point.y },
        startTime: millis()
      });
    }

    // 2. Cast ray from sensor to endpoint
    let rayCells = castRay(sensorOrigin, point);

    // 3. Update cells along ray as free (except endpoint)
    for (let cell of rayCells) {
      let cellKey = `${cell.row},${cell.col}`;

      // Only update as free if not already marked occupied in this scan
      if (!occupiedCells.has(cellKey)) {
        if (cell.row >= 0 && cell.row < gridRows && cell.col >= 0 && cell.col < gridCols) {
          updateCellOccupancy(grid[cell.row][cell.col], L_free);
        }
      }
    }
  }
}

function pointInTriangle(point, a, b, c) {
  // Using barycentric coordinates
  let denom = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  if (Math.abs(denom) < 0.0001) return false;

  let alpha = ((b.y - c.y) * (point.x - c.x) + (c.x - b.x) * (point.y - c.y)) / denom;
  let beta = ((c.y - a.y) * (point.x - c.x) + (a.x - c.x) * (point.y - c.y)) / denom;
  let gamma = 1 - alpha - beta;

  return alpha >= 0 && beta >= 0 && gamma >= 0;
}

function toggleDisplayMode() {
  showProbabilities = !showProbabilities;

  // Update button text
  let button = document.getElementById('toggleButton');
  if (showProbabilities) {
    button.textContent = 'Toggle to Outline Mode';
  } else {
    button.textContent = 'Toggle to Probability Mode';
  }
}

// Log-odds conversion functions
function probabilityFromLogOdds(logOdds) {
  return 1.0 / (1.0 + Math.exp(-logOdds));
}

function logOddsFromProbability(probability) {
  // Clamp probability to avoid division by zero
  probability = Math.max(0.001, Math.min(0.999, probability));
  return Math.log(probability / (1.0 - probability));
}

// Ray casting using Bresenham's line algorithm
function castRay(origin, endpoint) {
  let cells = [];
  let x0 = Math.floor(origin.x / boxSize);
  let y0 = Math.floor(origin.y / boxSize);
  let x1 = Math.floor(endpoint.x / boxSize);
  let y1 = Math.floor(endpoint.y / boxSize);

  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1;
  let sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  let x = x0;
  let y = y0;

  while (x !== x1 || y !== y1) {
    if (x >= 0 && x < gridCols && y >= 0 && y < gridRows) {
      cells.push({ row: y, col: x });
    }

    let e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }

  return cells;
}

// Update cell occupancy with log-odds
function updateCellOccupancy(cell, logOddsUpdate) {
  cell.logOdds += logOddsUpdate;
  cell.logOdds = Math.max(Math.min(cell.logOdds, L_max), L_min);
  cell.probability = probabilityFromLogOdds(cell.logOdds);
}

// Ray animation system
function drawRayAnimations() {
  let currentTime = millis();

  for (let i = rayAnimations.length - 1; i >= 0; i--) {
    let ray = rayAnimations[i];
    let elapsed = currentTime - ray.startTime;
    let progress = elapsed / animationDuration;

    if (progress >= 1) {
      rayAnimations.splice(i, 1);
      continue;
    }

    // Draw ray with fading effect
    let alpha = 255 * (1 - progress);
    stroke(255, 255, 0, alpha);
    strokeWeight(2);
    line(ray.origin.x, ray.origin.y, ray.endpoint.x, ray.endpoint.y);
  }
}

function placeImage(x, y) {
  console.log('placeImage called with:', x, y);
  if (!selectedImage) {
    console.log('No selectedImage!');
    return;
  }

  console.log('selectedImage:', selectedImage);

  // Store a copy of selectedImage before it gets nullified
  let imageToPlace = {
    src: selectedImage.src,
    originalWidth: selectedImage.originalWidth,
    originalHeight: selectedImage.originalHeight,
    points: [...selectedImage.points] // Deep copy the points array
  };

  // Calculate scale to fit image reasonably on canvas
  let maxSize = Math.min(canvasWidth, canvasHeight) * 0.3; // Max 30% of canvas
  let scale = Math.min(maxSize / imageToPlace.originalWidth, maxSize / imageToPlace.originalHeight);

  let scaledWidth = imageToPlace.originalWidth * scale;
  let scaledHeight = imageToPlace.originalHeight * scale;

  console.log('Scale:', scale, 'Scaled size:', scaledWidth, 'x', scaledHeight);

  // Load the image
  console.log('Loading image:', imageToPlace.src);
  loadImage(imageToPlace.src, function(img) {
    console.log('Image loaded successfully:', img);
    let placedImg = {
      img: img,
      x: x - scaledWidth / 2,
      y: y - scaledHeight / 2,
      width: scaledWidth,
      height: scaledHeight,
      alpha: 255,
      fadeStartTime: millis() + 2000, // Start fading after 2 seconds
      originalImage: imageToPlace // Use the copied reference
    };

    placedImages.push(placedImg);
    console.log('Added to placedImages. Total count:', placedImages.length);

    // Generate normalized points for this placement
    generateNormalizedPoints(placedImg);
  }, function(error) {
    console.error('Failed to load image:', error);
  });

  selectedImage = null;
}

function generateNormalizedPoints(placedImg) {
  console.log('generateNormalizedPoints called');
  console.log('placedImg.originalImage:', placedImg.originalImage);

  // Clear existing points and add new ones based on the placed image
  points = [];

  if (!placedImg.originalImage || !placedImg.originalImage.points) {
    console.error('No originalImage or points data!');
    return;
  }

  console.log('Original points count:', placedImg.originalImage.points.length);

  for (let point of placedImg.originalImage.points) {
    // Convert from image coordinates (bottom-left origin) to canvas coordinates (top-left origin)
    let normalizedX = point.x / placedImg.originalImage.originalWidth;
    let normalizedY = 1 - (point.y / placedImg.originalImage.originalHeight); // Flip Y axis

    // Scale to placed image size and position
    let canvasX = placedImg.x + normalizedX * placedImg.width;
    let canvasY = placedImg.y + normalizedY * placedImg.height;

    points.push({
      x: canvasX,
      y: canvasY
    });
  }

  console.log(`Generated ${points.length} normalized points for placed image`);
}

function updateImageAlpha() {
  let currentTime = millis();

  for (let placedImg of placedImages) {
    if (currentTime > placedImg.fadeStartTime && placedImg.alpha > 0) {
      let fadeProgress = (currentTime - placedImg.fadeStartTime) / 1000; // 1 second fade
      placedImg.alpha = Math.max(0, 255 * (1 - fadeProgress));
    }
  }
}