// Track editor logic

let editing = false;
let currentSegment = null;

function enterEditorMode() {
    editorMode = true;
    menu.style.display = 'none';
    controls.style.display = 'block'; // Show controls in editor
    canvas.style.cursor = 'crosshair';
    drawEditor();
    canvas.addEventListener('mousedown', startSegment);
    canvas.addEventListener('mousemove', updateSegment);
    canvas.addEventListener('mouseup', endSegment);
    window.addEventListener('keydown', e => {
        if (e.key === 'Escape') exitEditorMode();
    });
}

function exitEditorMode() {
    editorMode = false;
    menu.style.display = 'block';
    controls.style.display = 'none';
    canvas.style.cursor = 'default';
    canvas.removeEventListener('mousedown', startSegment);
    canvas.removeEventListener('mousemove', updateSegment);
    canvas.removeEventListener('mouseup', endSegment);
    // Recompute waypoints from track (simple approximation)
    computeWaypoints();
}

function drawEditor() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'black';
    for (let wall of track) {
        ctx.beginPath();
        ctx.moveTo(wall.x1, wall.y1);
        ctx.lineTo(wall.x2, wall.y2);
        ctx.stroke();
    }
    if (currentSegment) {
        ctx.beginPath();
        ctx.moveTo(currentSegment.x1, currentSegment.y1);
        ctx.lineTo(currentSegment.x2, currentSegment.y2);
        ctx.stroke();
    }
    if (editorMode) requestAnimationFrame(drawEditor);
}

function startSegment(e) {
    const rect = canvas.getBoundingClientRect();
    currentSegment = {
        x1: e.clientX - rect.left,
        y1: e.clientY - rect.top,
        x2: e.clientX - rect.left,
        y2: e.clientY - rect.top
    };
}

function updateSegment(e) {
    if (!currentSegment) return;
    const rect = canvas.getBoundingClientRect();
    currentSegment.x2 = e.clientX - rect.left;
    currentSegment.y2 = e.clientY - rect.top;
}

function endSegment() {
    if (currentSegment) {
        track.push(currentSegment);
        currentSegment = null;
    }
}

function computeWaypoints() {
    // Simple: Assume oval, generate 4 points. For custom, could improve but keep simple
    waypoints = [
        {x: canvas.width / 2, y: 100},
        {x: canvas.width - 100, y: canvas.height / 2},
        {x: canvas.width / 2, y: canvas.height - 100},
        {x: 100, y: canvas.height / 2}
    ];
}

function saveTrack() {
    localStorage.setItem('chariotTrack', JSON.stringify(track));
    alert('Track saved!');
}

function loadTrack() {
    const saved = localStorage.getItem('chariotTrack');
    if (saved) {
        track = JSON.parse(saved);
        computeWaypoints();
        alert('Track loaded!');
    }
}