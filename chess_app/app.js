let board = null;
let game = new Chess();
let playerColor = Math.random() > 0.5 ? 'w' : 'b';
let $status = $('#game-status');
let $history = $('#move-history');
let promotionMove = null;

// Difficulty handling
const urlParams = new URLSearchParams(window.location.search);
const currentDifficulty = urlParams.get('difficulty') || 'hard';
let searchDepth = 3;

if (currentDifficulty === 'easy') searchDepth = 1;
else if (currentDifficulty === 'normal') searchDepth = 2;
else if (currentDifficulty === 'hard') searchDepth = 3;
else if (currentDifficulty === 'grandmaster') searchDepth = 4;

// Update UI select
$('#difficulty').val(currentDifficulty);

/* --- GRANDMASTER ENGINE (SMART & AGGRESSIVE) --- */

const PIECE_VALUES = { p: 10, r: 50, n: 30, b: 30, q: 90, k: 900 };

// Piece-Square Tables (PST) for smarter positioning
const PST = {
    p: [
        [0,  0,  0,  0,  0,  0,  0,  0],
        [50, 50, 50, 50, 50, 50, 50, 50],
        [10, 10, 20, 30, 30, 20, 10, 10],
        [5,  5, 10, 25, 25, 10,  5,  5],
        [0,  0,  0, 20, 20,  0,  0,  0],
        [5, -5,-10,  0,  0,-10, -5,  5],
        [5, 10, 10,-20,-20, 10, 10,  5],
        [0,  0,  0,  0,  0,  0,  0,  0]
    ],
    n: [
        [-50,-40,-30,-30,-30,-30,-40,-50],
        [-40,-20,  0,  0,  0,  0,-20,-40],
        [-30,  0, 10, 15, 15, 10,  0,-30],
        [-30,  5, 15, 20, 20, 15,  5,-30],
        [-30,  0, 15, 20, 20, 15,  0,-30],
        [-30,  5, 10, 15, 15, 10,  5,-30],
        [-40,-20,  0,  5,  5,  0,-20,-40],
        [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
        [-20,-10,-10,-10,-10,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5, 10, 10,  5,  0,-10],
        [-10,  5,  5, 10, 10,  5,  5,-10],
        [-10,  0, 10, 10, 10, 10,  0,-10],
        [-10, 10, 10, 10, 10, 10, 10,-10],
        [-10,  5,  0,  0,  0,  0,  5,-10],
        [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
        [0,  0,  0,  0,  0,  0,  0,  0],
        [5, 10, 10, 10, 10, 10, 10,  5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [0,  0,  0,  5,  5,  0,  0,  0]
    ],
    q: [
        [-20,-10,-10, -5, -5,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5,  5,  5,  5,  0,-10],
        [-5,  0,  5,  5,  5,  5,  0, -5],
        [0,  0,  5,  5,  5,  5,  0, -5],
        [-10,  5,  5,  5,  5,  5,  0,-10],
        [-10,  0,  5,  0,  0,  0,  0,-10],
        [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    k: [
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-20,-30,-30,-40,-40,-30,-30,-20],
        [-10,-20,-20,-20,-20,-20,-20,-10],
        [20, 20,  0,  0,  0,  0, 20, 20],
        [20, 30, 10,  0,  0, 10, 30, 20]
    ]
};

function evaluateBoard(game) {
    let totalEvaluation = 0;
    const b = game.board();
    for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
            const p = b[i][j];
            if (p) {
                let val = PIECE_VALUES[p.type];
                // Apply PST bonus
                if (PST[p.type]) {
                    val += (p.color === 'w' ? PST[p.type][i][j] : PST[p.type][7 - i][j]);
                }
                totalEvaluation += (p.color === 'w' ? val : -val);
            }
        }
    }
    return totalEvaluation;
}

function getMoveScore(move) {
    if (move.includes('#')) return 1000;
    if (move.includes('+')) return 500;
    if (move.includes('x')) return 100;
    return 0;
}

function minimax(game, depth, alpha, beta, isMaximizingPlayer) {
    if (depth === 0 || game.game_over()) {
        return evaluateBoard(game);
    }
    
    const moves = game.moves().sort((a, b) => getMoveScore(b) - getMoveScore(a));

    if (isMaximizingPlayer) {
        let bestEval = -1000000;
        for (let m of moves) {
            game.move(m);
            bestEval = Math.max(bestEval, minimax(game, depth - 1, alpha, beta, false));
            game.undo();
            alpha = Math.max(alpha, bestEval);
            if (beta <= alpha) break;
        }
        return bestEval;
    } else {
        let bestEval = 1000000;
        for (let m of moves) {
            game.move(m);
            bestEval = Math.min(bestEval, minimax(game, depth - 1, alpha, beta, true));
            game.undo();
            beta = Math.min(beta, bestEval);
            if (beta <= alpha) break;
        }
        return bestEval;
    }
}

function getBestMove(game) {
    const moves = game.moves().sort((a, b) => getMoveScore(b) - getMoveScore(a));
    if (moves.length === 0) return null;

    let bestMove = null;
    const isWhite = game.turn() === 'w';
    let bestValue = isWhite ? -1000000 : 1000000;

    for (let m of moves) {
        game.move(m);
        const boardValue = minimax(game, searchDepth, -1000000, 1000000, !isWhite);
        game.undo();

        if (isWhite) {
            if (boardValue > bestValue) {
                bestValue = boardValue;
                bestMove = m;
            }
        } else {
            if (boardValue < bestValue) {
                bestValue = boardValue;
                bestMove = m;
            }
        }
    }
    return bestMove;
}

/* --- UI HELPERS --- */

function removeHighlights() {
    $('#board .square-55d63').removeClass('highlight-m08da');
}

function highlightMove(from, to) {
    removeHighlights();
    $(`#board .square-${from}`).addClass('highlight-m08da');
    $(`#board .square-${to}`).addClass('highlight-m08da');
}

function updateStatus() {
    let status = '';
    let moveColor = game.turn() === 'b' ? 'Black' : 'White';
    const isPlayerTurn = game.turn() === playerColor;

    if (game.in_checkmate()) {
        status = 'Checkmate! ' + (game.turn() === 'w' ? 'Black' : 'White') + ' wins.';
    } else if (game.in_draw()) {
        status = 'Draw.';
    } else {
        status = moveColor + (isPlayerTurn ? ' (Your Turn)' : ' (Thinking...)');
        if (game.in_check()) status += ' [In Check]';
    }

    $status.html(status);
    $history.empty();
    game.history().forEach((m, i) => {
        $history.append(`<div class="move-entry">${i + 1}. ${m}</div>`);
    });
    $history.scrollTop($history[0].scrollHeight);
}

/* --- PROMOTION LOGIC --- */

function showPromotionModal(source, target) {
    promotionMove = { from: source, to: target };
    $('#promotion-modal').fadeIn(200);
}

$('.promo-choice').on('click', function() {
    const piece = $(this).data('piece');
    $('#promotion-modal').fadeOut(200);
    game.move({ from: promotionMove.from, to: promotionMove.to, promotion: piece });
    board.position(game.fen());
    highlightMove(promotionMove.from, promotionMove.to);
    updateStatus();
    makeAiMove();
});

/* --- BOARD HANDLERS --- */

function onDragStart(source, piece) {
    if (game.game_over()) return false;
    if (game.turn() !== playerColor || piece.charAt(0) !== playerColor) return false;
}

function makeAiMove() {
    if (game.game_over()) return;
    const delay = 250; // Faster AI response
    window.setTimeout(() => {
        const bestMove = getBestMove(game);
        const moveObj = game.move(bestMove);
        board.position(game.fen());
        highlightMove(moveObj.from, moveObj.to);
        updateStatus();
    }, delay);
}

function onDrop(source, target) {
    const piece = game.get(source);
    const isPromotion = piece && piece.type === 'p' && 
                        ((playerColor === 'w' && target[1] === '8') || 
                         (playerColor === 'b' && target[1] === '1'));

    if (isPromotion) {
        const moves = game.moves({ verbose: true });
        if (!moves.some(m => m.from === source && m.to === target)) return 'snapback';
        showPromotionModal(source, target);
        return;
    }

    const move = game.move({ from: source, to: target, promotion: 'q' });
    if (move === null) return 'snapback';

    highlightMove(source, target);
    updateStatus();
    makeAiMove();
}

function initGame() {
    game.reset();
    playerColor = Math.random() > 0.5 ? 'w' : 'b';
    const config = {
        draggable: true,
        position: 'start',
        orientation: playerColor === 'w' ? 'white' : 'black',
        onDragStart,
        onDrop,
        onSnapEnd: () => board.position(game.fen()),
        pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
    };
    if (board) board.destroy();
    board = Chessboard('board', config);
    removeHighlights();
    updateStatus();
    if (playerColor === 'b') makeAiMove();
}

$('#restart-btn').on('click', initGame);
$('#undo-btn').on('click', () => {
    game.undo(); game.undo();
    board.position(game.fen());
    removeHighlights();
    updateStatus();
});

initGame();
