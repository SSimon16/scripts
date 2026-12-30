// ==UserScript==
// @name         YouTube Video Watch Timer Prompt
// @namespace    http://tampermonkey.net
// @version      2.0
// @description  Prompts for a watch duration when a new YouTube video starts and shows a live countdown
// @author       You
// @match        https://www.youtube.com/*
// @match        https://youtube.com/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    let lastVideoId = '';
    let timerInterval = null;
    let endTime = 0;
    let widget = null;
    let display = null;
    let statusLine = null;
    let playVideo = null;      // video element we're watching for a resume-play
    let playHandler = null;    // its 'play' listener

    // ---------- UI ----------

    function el(tag, styles, text) {
        const node = document.createElement(tag);
        if (styles) Object.assign(node.style, styles);
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function makeButton(label, onClick) {
        const btn = el('button', {
            background: 'rgba(255,255,255,0.15)',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            padding: '4px 8px',
            fontSize: '12px',
            cursor: 'pointer'
        }, label);
        btn.addEventListener('click', onClick);
        return btn;
    }

    function createWidget() {
        if (widget && document.body.contains(widget)) return;

        widget = el('div', {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            zIndex: '999999',
            background: 'rgba(20,20,20,0.92)',
            color: '#fff',
            fontFamily: 'Roboto, Arial, sans-serif',
            padding: '10px 14px',
            borderRadius: '10px',
            boxShadow: '0 4px 14px rgba(0,0,0,0.5)',
            textAlign: 'center',
            minWidth: '140px',
            userSelect: 'none'
        });

        statusLine = el('div', { fontSize: '11px', opacity: '0.7', marginBottom: '2px' }, 'Time remaining');
        display = el('div', { fontSize: '26px', fontWeight: '600', fontVariantNumeric: 'tabular-nums' }, '--:--');

        const buttons = el('div', { marginTop: '8px', display: 'flex', gap: '6px', justifyContent: 'center' });
        buttons.appendChild(makeButton('+1 min', () => {
            if (endTime) { endTime += 60 * 1000; updateDisplay(); }
        }));
        buttons.appendChild(makeButton('Cancel', cancelTimer));

        widget.append(statusLine, display, buttons);
        document.body.appendChild(widget);
    }

    function removeWidget() {
        if (widget) {
            widget.remove();
            widget = null;
        }
    }

    function formatTime(ms) {
        const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);
        const s = totalSeconds % 60;
        const pad = (n) => String(n).padStart(2, '0');
        return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    }

    function updateDisplay() {
        if (!display) return;
        const remaining = endTime - Date.now();
        display.textContent = formatTime(remaining);
        display.style.color = remaining <= 30000 ? '#ff6b6b' : '#fff';
    }

    // ---------- Timer logic ----------

    function clearTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        endTime = 0;
    }

    function removePlayListener() {
        if (playVideo && playHandler) {
            playVideo.removeEventListener('play', playHandler);
        }
        playVideo = null;
        playHandler = null;
    }

    function cancelTimer() {
        clearTimer();
        removePlayListener();
        removeWidget();
    }

    function startTimer(minutes) {
        clearTimer();
        endTime = Date.now() + minutes * 60 * 1000;
        createWidget();
        statusLine.textContent = 'Time remaining';
        updateDisplay();

        timerInterval = setInterval(() => {
            if (Date.now() >= endTime) {
                timeUp();
            } else {
                updateDisplay();
            }
        }, 250);
    }

    function timeUp() {
        clearTimer();
        const video = document.querySelector('video');
        if (video) video.pause();

        if (display) {
            display.textContent = "Time's up!";
            display.style.color = '#ff6b6b';
            display.style.fontSize = '20px';
        }
        if (statusLine) statusLine.textContent = 'Press play to set a new timer';

        // If the user presses play again, prompt for a new timer
        if (video) {
            removePlayListener();
            playVideo = video;
            playHandler = () => {
                // Stop playback right away so nothing plays while the prompt is open
                video.pause();
                triggerTimerPrompt();
            };
            video.addEventListener('play', playHandler);
        }
    }

    function triggerTimerPrompt() {
        cancelTimer();

        const video = document.querySelector('video');
        if (video) video.pause();

        const input = prompt(
            'How many minutes do you want to watch this video for?\n(Leave blank or cancel for no limit)'
        );

        const minutes = input !== null ? parseFloat(input) : NaN;
        if (video) video.play();

        if (!isNaN(minutes) && minutes > 0) {
            startTimer(minutes);
        }
    }

    // ---------- Video change detection ----------

    function checkVideoChange() {
        if (!window.location.pathname.startsWith('/watch')) {
            // Left the watch page: clean up
            if (timerInterval || widget) cancelTimer();
            lastVideoId = '';
            return;
        }

        const currentVideoId = new URLSearchParams(window.location.search).get('v');
        if (currentVideoId && currentVideoId !== lastVideoId) {
            lastVideoId = currentVideoId;
            triggerTimerPrompt();
        }
    }

    setInterval(checkVideoChange, 1000);
})();
