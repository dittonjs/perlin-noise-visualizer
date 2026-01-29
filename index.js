// Canvas setup
const canvas = document.getElementById('noiseCanvas');
const ctx = canvas.getContext('2d');

// Grid configuration
const GRID_SIZE = 3; // 3x3 grid
const DEFAULT_CANVAS_SIZE = 1000;
const DEFAULT_GRID_PADDING = 150;

// Dynamic canvas size variables (will be updated in embedded mode)
let CANVAS_SIZE = DEFAULT_CANVAS_SIZE;
let GRID_PADDING = DEFAULT_GRID_PADDING;
let GRID_WIDTH = CANVAS_SIZE - (2 * GRID_PADDING);
let cellSize = GRID_WIDTH / GRID_SIZE;

// Initialize canvas size
canvas.width = CANVAS_SIZE;
canvas.height = CANVAS_SIZE;

// Gradient vectors storage: gradients[gridY][gridX] = {x, y}
const gradients = [];

// Toggle for showing noise values
let showNoiseValues = true;

// Track if gradients are initialized
let gradientsInitialized = false;

// Initialize gradient vectors randomly
function initializeGradients() {
    for (let y = 0; y <= GRID_SIZE; y++) {
        gradients[y] = [];
        for (let x = 0; x <= GRID_SIZE; x++) {
            const angle = Math.random() * Math.PI * 2;
            gradients[y][x] = {
                x: Math.cos(angle),
                y: Math.sin(angle)
            };
        }
    }
    gradientsInitialized = true;
}

// Smooth interpolation function (smoothstep)
function smoothstep(t) {
    return t * t * (3 - 2 * t);
}

// Linear interpolation
function lerp(a, b, t) {
    return a + (b - a) * t;
}

// Calculate Perlin noise value at a given point (returns raw value between -1 and 1)
// x, y are canvas coordinates
function perlinNoiseRaw(x, y) {
    // Convert canvas coordinates to grid-relative coordinates
    const gridRelativeX = x - GRID_PADDING;
    const gridRelativeY = y - GRID_PADDING;

    // Find the grid cell
    const gridX = Math.floor(gridRelativeX / cellSize);
    const gridY = Math.floor(gridRelativeY / cellSize);

    // Ensure we're within bounds
    if (gridX < 0 || gridX >= GRID_SIZE || gridY < 0 || gridY >= GRID_SIZE) {
        return 0;
    }

    // Get local position within the cell (0 to 1)
    const fx = (gridRelativeX % cellSize) / cellSize;
    const fy = (gridRelativeY % cellSize) / cellSize;

    // Get the four corner gradients (with safety checks)
    if (!gradientsInitialized || !gradients[gridY] || !gradients[gridY][gridX] ||
        !gradients[gridY][gridX + 1] || !gradients[gridY + 1] ||
        !gradients[gridY + 1][gridX] || !gradients[gridY + 1][gridX + 1]) {
        return 0;
    }

    const topLeft = gradients[gridY][gridX];
    const topRight = gradients[gridY][gridX + 1];
    const bottomLeft = gradients[gridY + 1][gridX];
    const bottomRight = gradients[gridY + 1][gridX + 1];

    // Calculate distance vectors from point to each corner
    const dTopLeft = { x: fx, y: fy };
    const dTopRight = { x: fx - 1, y: fy };
    const dBottomLeft = { x: fx, y: fy - 1 };
    const dBottomRight = { x: fx - 1, y: fy - 1 };

    // Compute dot products
    const dotTopLeft = dTopLeft.x * topLeft.x + dTopLeft.y * topLeft.y;
    const dotTopRight = dTopRight.x * topRight.x + dTopRight.y * topRight.y;
    const dotBottomLeft = dBottomLeft.x * bottomLeft.x + dBottomLeft.y * bottomLeft.y;
    const dotBottomRight = dBottomRight.x * bottomRight.x + dBottomRight.y * bottomRight.y;

    // Apply smoothstep interpolation
    const sx = smoothstep(fx);
    const sy = smoothstep(fy);

    // Interpolate horizontally
    const top = lerp(dotTopLeft, dotTopRight, sx);
    const bottom = lerp(dotBottomLeft, dotBottomRight, sx);

    // Interpolate vertically
    const value = lerp(top, bottom, sy);

    // Return raw value (typically ranges from -1 to 1)
    return value;
}

// Legacy function for backward compatibility (normalized 0-1)
function perlinNoise(x, y) {
    return (perlinNoiseRaw(x, y) + 1) / 2;
}

// Convert raw noise value (-1 to 1) to color
// -1 = blue, 0 = white, 1 = red
function noiseToColor(rawValue) {
    // Clamp value to -1 to 1 range
    const value = Math.max(-1, Math.min(1, rawValue));

    if (value < 0) {
        // Blue to white (value goes from -1 to 0)
        const t = (value + 1); // Maps -1 to 0, 0 to 1
        const r = Math.floor(t * 255);
        const g = Math.floor(t * 255);
        const b = 255;
        return `rgb(${r}, ${g}, ${b})`;
    } else {
        // White to red (value goes from 0 to 1)
        const r = 255;
        const g = Math.floor((1 - value) * 255);
        const b = Math.floor((1 - value) * 255);
        return `rgb(${r}, ${g}, ${b})`;
    }
}

// Draw the noise visualization
function drawNoise() {
    const SUB_CELLS_PER_CELL = 20; // 20x20 sub-cells per grid cell
    const subCellSize = cellSize / SUB_CELLS_PER_CELL;
    const totalSubCells = GRID_SIZE * SUB_CELLS_PER_CELL;

    const imageData = ctx.createImageData(CANVAS_SIZE, CANVAS_SIZE);
    const data = imageData.data;

    // Sample noise at each sub-cell and fill the entire sub-cell with that color
    // Only draw within the grid area (with padding)
    for (let subY = 0; subY < totalSubCells; subY++) {
        for (let subX = 0; subX < totalSubCells; subX++) {
            // Sample at center of sub-cell (in grid-relative coordinates)
            const gridRelativeX = (subX + 0.5) * subCellSize;
            const gridRelativeY = (subY + 0.5) * subCellSize;

            // Ensure we're within grid bounds
            if (gridRelativeX >= GRID_WIDTH || gridRelativeY >= GRID_WIDTH) {
                continue;
            }

            // Convert to canvas coordinates for noise calculation
            const sampleX = GRID_PADDING + gridRelativeX;
            const sampleY = GRID_PADDING + gridRelativeY;

            const noiseValue = perlinNoiseRaw(sampleX, sampleY);
            const color = noiseToColor(noiseValue);

            // Parse RGB from color string
            const rgb = color.match(/\d+/g);
            const r = parseInt(rgb[0]);
            const g = parseInt(rgb[1]);
            const b = parseInt(rgb[2]);

            // Fill entire sub-cell with this color (in canvas coordinates)
            // Calculate grid-relative positions first
            const gridStartX = subX * subCellSize;
            const gridStartY = subY * subCellSize;
            const gridEndX = Math.min((subX + 1) * subCellSize, GRID_WIDTH);
            const gridEndY = Math.min((subY + 1) * subCellSize, GRID_WIDTH);

            // Convert to canvas coordinates
            const startX = Math.floor(GRID_PADDING + gridStartX);
            const startY = Math.floor(GRID_PADDING + gridStartY);
            const endX = Math.ceil(GRID_PADDING + gridEndX);
            const endY = Math.ceil(GRID_PADDING + gridEndY);

            // Ensure we don't exceed canvas bounds
            const clampedStartX = Math.max(0, startX);
            const clampedStartY = Math.max(0, startY);
            const clampedEndX = Math.min(endX, CANVAS_SIZE);
            const clampedEndY = Math.min(endY, CANVAS_SIZE);

            for (let y = clampedStartY; y < clampedEndY; y++) {
                for (let x = clampedStartX; x < clampedEndX; x++) {
                    const index = (y * CANVAS_SIZE + x) * 4;
                    data[index] = r;     // Red
                    data[index + 1] = g; // Green
                    data[index + 2] = b; // Blue
                    data[index + 3] = 255; // Alpha
                }
            }
        }
    }

    ctx.putImageData(imageData, 0, 0);
}

// Draw grid lines
function drawGrid() {
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;

    for (let i = 0; i <= GRID_SIZE; i++) {
        const pos = GRID_PADDING + i * cellSize;
        // Vertical lines
        ctx.beginPath();
        ctx.moveTo(pos, GRID_PADDING);
        ctx.lineTo(pos, GRID_PADDING + GRID_WIDTH);
        ctx.stroke();

        // Horizontal lines
        ctx.beginPath();
        ctx.moveTo(GRID_PADDING, pos);
        ctx.lineTo(GRID_PADDING + GRID_WIDTH, pos);
        ctx.stroke();
    }
}

// Draw gradient vectors as arrows
function drawVectors() {
    if (!gradientsInitialized) {
        return;
    }

    const baseVectorLength = cellSize * 0.3; // Base vector length for display

    for (let y = 0; y <= GRID_SIZE; y++) {
        if (!gradients[y]) continue;

        for (let x = 0; x <= GRID_SIZE; x++) {
            if (!gradients[y][x]) continue;

            const gridX = GRID_PADDING + x * cellSize;
            const gridY = GRID_PADDING + y * cellSize;
            const gradient = gradients[y][x];

            // Calculate endpoint - no clipping, vectors can extend beyond grid
            const endX = gridX + gradient.x * baseVectorLength;
            const endY = gridY + gradient.y * baseVectorLength;

            // Draw vector line
            ctx.strokeStyle = '#00ff00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(gridX, gridY);
            ctx.lineTo(endX, endY);
            ctx.stroke();

            // Draw arrowhead
            const angle = Math.atan2(gradient.y, gradient.x);
            const arrowLength = 8;
            const arrowAngle = Math.PI / 6;

            ctx.beginPath();
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - arrowLength * Math.cos(angle - arrowAngle),
                endY - arrowLength * Math.sin(angle - arrowAngle)
            );
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - arrowLength * Math.cos(angle + arrowAngle),
                endY - arrowLength * Math.sin(angle + arrowAngle)
            );
            ctx.stroke();

            // Draw grid point
            ctx.fillStyle = '#00ff00';
            ctx.beginPath();
            ctx.arc(gridX, gridY, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// Get sub-cell coordinates from pixel position (canvas coordinates)
function getSubCellFromPosition(x, y) {
    const SUB_CELLS_PER_CELL = 20;
    const subCellSize = cellSize / SUB_CELLS_PER_CELL;

    // Convert to grid-relative coordinates
    const gridRelativeX = x - GRID_PADDING;
    const gridRelativeY = y - GRID_PADDING;

    const subX = Math.floor(gridRelativeX / subCellSize);
    const subY = Math.floor(gridRelativeY / subCellSize);

    return { subX, subY, subCellSize };
}

// Render everything
function render() {
    // Clear canvas
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Draw noise
    drawNoise();

    // Draw grid lines
    drawGrid();

    // Draw vectors
    drawVectors();
}

// Mouse interaction state
let isDragging = false;
let draggedGridX = -1;
let draggedGridY = -1;
let animationFrameId = null;

// Convert display coordinates to canvas coordinates
function getCanvasCoordinates(e) {
    const rect = canvas.getBoundingClientRect();
    const displayX = e.clientX - rect.left;
    const displayY = e.clientY - rect.top;

    // Scale to canvas internal resolution
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
        x: displayX * scaleX,
        y: displayY * scaleY
    };
}

// Check if mouse is near a vector endpoint
function getVectorAtPoint(mouseX, mouseY) {
    if (!gradientsInitialized) {
        return null;
    }

    const threshold = 20; // pixels
    const vectorLength = cellSize * 0.3;

    for (let y = 0; y <= GRID_SIZE; y++) {
        if (!gradients[y]) continue;

        for (let x = 0; x <= GRID_SIZE; x++) {
            if (!gradients[y][x]) continue;

            const gridX = GRID_PADDING + x * cellSize;
            const gridY = GRID_PADDING + y * cellSize;
            const gradient = gradients[y][x];

            const endX = gridX + gradient.x * vectorLength;
            const endY = gridY + gradient.y * vectorLength;

            const dx = mouseX - endX;
            const dy = mouseY - endY;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < threshold) {
                return { x, y };
            }
        }
    }

    return null;
}

// Update vector based on mouse position
function updateVector(gridX, gridY, mouseX, mouseY) {
    const gridPixelX = GRID_PADDING + gridX * cellSize;
    const gridPixelY = GRID_PADDING + gridY * cellSize;

    const dx = mouseX - gridPixelX;
    const dy = mouseY - gridPixelY;
    const length = Math.sqrt(dx * dx + dy * dy);

    if (length > 0) {
        // Normalize to unit vector
        gradients[gridY][gridX] = {
            x: dx / length,
            y: dy / length
        };
    }
}

// Mouse event handlers
canvas.addEventListener('mousedown', (e) => {
    const coords = getCanvasCoordinates(e);
    const mouseX = coords.x;
    const mouseY = coords.y;

    const vector = getVectorAtPoint(mouseX, mouseY);
    if (vector) {
        isDragging = true;
        draggedGridX = vector.x;
        draggedGridY = vector.y;
        canvas.style.cursor = 'grabbing';
    }
});

canvas.addEventListener('mousemove', (e) => {
    const coords = getCanvasCoordinates(e);
    const mouseX = coords.x;
    const mouseY = coords.y;

    if (isDragging) {
        updateVector(draggedGridX, draggedGridY, mouseX, mouseY);

        // Cancel previous animation frame if pending
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
        }

        // Render with requestAnimationFrame for smooth updates
        animationFrameId = requestAnimationFrame(() => {
            render();
            animationFrameId = null;
        });

        // Hide tooltip while dragging
        if (tooltip) {
            tooltip.style.display = 'none';
        }
    } else {
        // Check if hovering over a vector
        const vector = getVectorAtPoint(mouseX, mouseY);
        canvas.style.cursor = vector ? 'grab' : 'crosshair';

        // Show noise value tooltip if enabled
        if (showNoiseValues && tooltip && !vector) {
            // Check if mouse is within the grid area
            if (mouseX >= GRID_PADDING && mouseX < GRID_PADDING + GRID_WIDTH &&
                mouseY >= GRID_PADDING && mouseY < GRID_PADDING + GRID_WIDTH) {
                const { subX, subY, subCellSize } = getSubCellFromPosition(mouseX, mouseY);
                const SUB_CELLS_PER_CELL = 20;
                const totalSubCells = GRID_SIZE * SUB_CELLS_PER_CELL;

                if (subX >= 0 && subX < totalSubCells && subY >= 0 && subY < totalSubCells) {
                    // Sample at center of sub-cell (convert grid-relative to canvas coordinates)
                    const sampleX = GRID_PADDING + (subX + 0.5) * subCellSize;
                    const sampleY = GRID_PADDING + (subY + 0.5) * subCellSize;

                    const noiseValue = perlinNoiseRaw(sampleX, sampleY);
                    const displayValue = noiseValue.toFixed(3);

                    // Position tooltip
                    tooltip.textContent = displayValue;
                    tooltip.style.left = (e.clientX + 10) + 'px';
                    tooltip.style.top = (e.clientY - 30) + 'px';
                    tooltip.style.display = 'block';
                } else {
                    tooltip.style.display = 'none';
                }
            } else {
                tooltip.style.display = 'none';
            }
        } else if (tooltip) {
            tooltip.style.display = 'none';
        }
    }
});

canvas.addEventListener('mouseup', () => {
    if (isDragging) {
        isDragging = false;
        draggedGridX = -1;
        draggedGridY = -1;
        canvas.style.cursor = 'crosshair';

        // Final render at full resolution
        render();
    }
});

canvas.addEventListener('mouseleave', () => {
    if (isDragging) {
        isDragging = false;
        draggedGridX = -1;
        draggedGridY = -1;
        canvas.style.cursor = 'crosshair';
        render();
    }
    // Hide tooltip when leaving canvas
    if (tooltip) {
        tooltip.style.display = 'none';
    }
});

// Check if we're in embedded mode
function isEmbeddedMode() {
    return document.body.classList.contains('embedded');
}

// Calculate canvas size based on window dimensions (for embedded mode)
function calculateCanvasSize() {
    if (!isEmbeddedMode()) {
        return DEFAULT_CANVAS_SIZE;
    }

    // Use window dimensions, leaving some margin
    const margin = 40;
    const availableWidth = window.innerWidth - margin;
    const availableHeight = window.innerHeight - margin;

    // Account for legend height (approximately 80px)
    const legendHeight = 80;
    const availableCanvasHeight = availableHeight - legendHeight;

    // Use the smaller dimension to maintain square aspect ratio
    const size = Math.min(availableWidth, availableCanvasHeight);

    // Ensure minimum size
    return Math.max(400, size);
}

// Update canvas and grid dimensions
function updateCanvasSize() {
    const newSize = calculateCanvasSize();

    if (newSize !== CANVAS_SIZE) {
        CANVAS_SIZE = newSize;

        // Scale padding proportionally
        GRID_PADDING = (DEFAULT_GRID_PADDING / DEFAULT_CANVAS_SIZE) * CANVAS_SIZE;
        GRID_WIDTH = CANVAS_SIZE - (2 * GRID_PADDING);
        cellSize = GRID_WIDTH / GRID_SIZE;

        // Update canvas internal dimensions (this is the resolution)
        canvas.width = CANVAS_SIZE;
        canvas.height = CANVAS_SIZE;

        // Set display size to match internal resolution (1:1 pixel mapping)
        canvas.style.width = CANVAS_SIZE + 'px';
        canvas.style.height = CANVAS_SIZE + 'px';

        // Re-render only if gradients are initialized
        if (gradientsInitialized) {
            render();
        }
    }
}

// Check for embedded mode query parameter
function checkEmbeddedMode() {
    const urlParams = new URLSearchParams(window.location.search);
    const embedded = urlParams.get('embedded');

    if (embedded === 'true' || embedded === '1' || embedded === 'yes') {
        document.body.classList.add('embedded');
        // Update canvas size for embedded mode (but don't render yet)
        const newSize = calculateCanvasSize();
        if (newSize !== CANVAS_SIZE) {
            CANVAS_SIZE = newSize;
            GRID_PADDING = (DEFAULT_GRID_PADDING / DEFAULT_CANVAS_SIZE) * CANVAS_SIZE;
            GRID_WIDTH = CANVAS_SIZE - (2 * GRID_PADDING);
            cellSize = GRID_WIDTH / GRID_SIZE;
            canvas.width = CANVAS_SIZE;
            canvas.height = CANVAS_SIZE;
            canvas.style.width = CANVAS_SIZE + 'px';
            canvas.style.height = CANVAS_SIZE + 'px';
        }
    }
}

// Initialize tooltip and toggle
const tooltip = document.getElementById('noiseTooltip');
const showValuesToggle = document.getElementById('showValuesToggle');

// Toggle checkbox handler
if (showValuesToggle) {
    showValuesToggle.addEventListener('change', (e) => {
        showNoiseValues = e.target.checked;
        if (!showNoiseValues && tooltip) {
            tooltip.style.display = 'none';
        }
    });
}

// Check for embedded mode
checkEmbeddedMode();

// Add resize listener for embedded mode
let resizeTimeout;
window.addEventListener('resize', () => {
    if (isEmbeddedMode()) {
        // Debounce resize events
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            updateCanvasSize();
        }, 100);
    }
});

// Initialize and render
initializeGradients();
render();
