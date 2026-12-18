import { getBoardLayout, VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from './renderer.js';

export function createEditorController(getConfig, onConfigChanged) {
    const state = {
        selected: true,
        dragMode: null, // 'move' | 'resize' | null
        startX: 0,
        startY: 0,
        origX: 0,
        origY: 0,
        origSize: 680
    };

    function hitHandle(x, y, layout) {
        const hx = layout.left + layout.size + 6;
        const hy = layout.top + layout.size + 6;
        const dx = x - hx;
        const dy = y - hy;
        return dx * dx + dy * dy <= 28 * 28;
    }

    function hitBoard(x, y, layout) {
        return (
            x >= layout.left - 10 &&
            x <= layout.left + layout.size + 10 &&
            y >= layout.top - 10 &&
            y <= layout.top + layout.size + 10
        );
    }

    function onPointerDown(x, y) {
        const config = getConfig();
        const layout = getBoardLayout(config);

        if (state.selected && hitHandle(x, y, layout)) {
            state.dragMode = 'resize';
            state.startX = x;
            state.startY = y;
            state.origSize = layout.size;
            return true;
        }

        if (hitBoard(x, y, layout)) {
            state.selected = true;
            state.dragMode = 'move';
            state.startX = x;
            state.startY = y;
            state.origX = layout.cx;
            state.origY = layout.cy;
            return true;
        }

        state.selected = false;
        state.dragMode = null;
        return false;
    }

    function onPointerMove(x, y) {
        if (!state.dragMode) return;
        const config = getConfig();
        if (!config.board) config.board = {};

        if (state.dragMode === 'move') {
            const half = (Number(config.board.size) || 680) / 2;
            const nx = Math.round(state.origX + (x - state.startX));
            const ny = Math.round(state.origY + (y - state.startY));
            config.board.x = Math.max(half + 10, Math.min(VIEWPORT_WIDTH - half - 10, nx));
            config.board.y = Math.max(half + 10, Math.min(VIEWPORT_HEIGHT - half - 10, ny));
            onConfigChanged();
        } else if (state.dragMode === 'resize') {
            const delta = Math.max(x - state.startX, y - state.startY);
            const nextSize = Math.round(Math.max(360, Math.min(700, state.origSize + delta * 2)));
            config.board.size = nextSize;
            const half = nextSize / 2;
            config.board.x = Math.max(half + 10, Math.min(VIEWPORT_WIDTH - half - 10, Number(config.board.x) || 360));
            config.board.y = Math.max(half + 10, Math.min(VIEWPORT_HEIGHT - half - 10, Number(config.board.y) || 640));
            onConfigChanged();
        }
    }

    function onPointerUp() {
        state.dragMode = null;
    }

    return {
        state,
        onPointerDown,
        onPointerMove,
        onPointerUp
    };
}
