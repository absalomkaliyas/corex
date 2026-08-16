"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { requestNzDiagramSvg } from "@/lib/nz-diagram-api";
import {
  getStoredAnthropicApiKey,
  hasNzAiKeyConfigured,
  saveStoredAnthropicApiKey,
} from "@/lib/nz-ai-settings";
import { requestNzSolveAnswer } from "@/lib/nz-solve-api";
import { NZ_SHEET_FONTS, wrapSelectionFontSize } from "@/lib/nz-sheet-fonts";
import {
  evaluateNzArithmetic,
  formatNzArithmeticResult,
  isPureArithmeticQuestion,
  looksLikeNzQuestion,
} from "@/lib/nz-solve-math";
import "./nz-my-sheet.css";

function escapeHtml(str: string): string {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function formatSolveBlockHtml(answer: string): string {
  const body = escapeHtml(answer).replace(/\n/g, "<br>");
  return `<div class="nz-solve-block" style="margin:10px 0; padding:10px; border-left:3px solid #1fc8d4; background:#f3f9fb; white-space:pre-wrap;" contenteditable="true"><strong>🧮 Nz-Solve:</strong><br>${body}</div><p></p>`;
}

function formatArithmeticBlockHtml(question: string, result: string): string {
  return `<div class="nz-solve-block" style="margin:10px 0; padding:10px; border-left:3px solid #1fc8d4; background:#f3f9fb;" contenteditable="true"><strong>🧮 Nz-Solve:</strong><br>${escapeHtml(question)} = ${escapeHtml(result)}</div><p></p>`;
}

function createSolvePlaceholder(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "nz-solve-placeholder";
  el.style.margin = "10px 0";
  el.style.padding = "10px";
  el.style.borderLeft = "3px solid #1fc8d4";
  el.style.background = "#f3f9fb";
  el.style.fontStyle = "italic";
  el.style.color = "#6b7280";
  el.textContent = "🧮 Nz-Solve is working on it…";
  return el;
}

function fillSolvePlaceholder(el: HTMLElement, answer: string) {
  el.className = "nz-solve-block";
  el.style.fontStyle = "normal";
  el.style.color = "";
  el.style.whiteSpace = "pre-wrap";
  el.innerHTML = `<strong>🧮 Nz-Solve:</strong><br>${escapeHtml(answer).replace(/\n/g, "<br>")}`;
  el.setAttribute("contenteditable", "true");
}

interface NzMySheetEditorProps {
  initialHtml: string;
  onChange: (html: string) => void;
  sheetKey?: string;
}

export function NzMySheetEditor({ initialHtml, onChange, sheetKey = "default" }: NzMySheetEditorProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const calcExprRef = useRef("");
  const selectedImgRef = useRef<HTMLImageElement | null>(null);
  const selectedBlockRef = useRef<HTMLElement | null>(null);
  const blockHandleRef = useRef<HTMLDivElement>(null);
  const selToolbarRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const undoStackRef = useRef<string[]>([]);
  const redoStackRef = useRef<string[]>([]);
  const lastSnapshotRef = useRef(initialHtml);
  const isRestoringRef = useRef(false);

  const [calcOpen, setCalcOpen] = useState(false);
  const [calcMounted, setCalcMounted] = useState(false);
  const [calcDisplay, setCalcDisplay] = useState("0");
  const [solveInput, setSolveInput] = useState("");
  const [solveBusy, setSolveBusy] = useState(false);
  const [wantDiagram, setWantDiagram] = useState(false);
  const [diagramBusy, setDiagramBusy] = useState(false);
  const [showApiKeyPanel, setShowApiKeyPanel] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [aiKeyReady, setAiKeyReady] = useState(false);
  const [lockBtnLabel, setLockBtnLabel] = useState("🔓 Fix in Place");
  const [watermarkBtnLabel, setWatermarkBtnLabel] = useState("💧 Watermark");
  const [showImgTools, setShowImgTools] = useState(false);
  const [showTextTools, setShowTextTools] = useState(false);
  const [showBlockTools, setShowBlockTools] = useState(false);
  const [selToolbarPos, setSelToolbarPos] = useState({ left: 0, top: 0, show: false });

  useEffect(() => {
    setAiKeyReady(hasNzAiKeyConfigured());
    setApiKeyInput(getStoredAnthropicApiKey());
    if (!hasNzAiKeyConfigured()) setShowApiKeyPanel(true);
  }, []);

  const saveApiKey = useCallback(() => {
    saveStoredAnthropicApiKey(apiKeyInput);
    setAiKeyReady(hasNzAiKeyConfigured());
    setShowApiKeyPanel(false);
  }, [apiKeyInput]);

  const emitChange = useCallback(() => {
    if (!pageRef.current) return;
    onChange(pageRef.current.innerHTML);
  }, [onChange]);

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(emitChange, 400);
  }, [emitChange]);

  useEffect(() => {
    if (!pageRef.current) return;
    if (pageRef.current.innerHTML !== initialHtml) {
      pageRef.current.innerHTML = initialHtml;
      undoStackRef.current = [];
      redoStackRef.current = [];
      lastSnapshotRef.current = initialHtml;
    }
  }, [sheetKey, initialHtml]);

  const pushUndoSnapshot = useCallback((previousHtml: string) => {
    if (isRestoringRef.current) return;
    undoStackRef.current.push(previousHtml);
    if (undoStackRef.current.length > 100) undoStackRef.current.shift();
    redoStackRef.current = [];
  }, []);

  const handlePageInput = useCallback(() => {
    if (isRestoringRef.current || !pageRef.current) return;
    const html = pageRef.current.innerHTML;
    if (html === lastSnapshotRef.current) return;
    pushUndoSnapshot(lastSnapshotRef.current);
    lastSnapshotRef.current = html;
    scheduleSave();
  }, [pushUndoSnapshot, scheduleSave]);

  const beforeProgrammaticEdit = useCallback(() => {
    if (isRestoringRef.current || !pageRef.current) return;
    pushUndoSnapshot(pageRef.current.innerHTML);
  }, [pushUndoSnapshot]);

  useEffect(() => {
    setCalcMounted(true);
  }, []);

  const getPage = () => pageRef.current;

  const insertHtmlAtCursor = useCallback(
    (html: string) => {
      const page = getPage();
      if (!page) return null;

      beforeProgrammaticEdit();
      page.focus();
      const selection = window.getSelection();
      let inserted: HTMLElement | null = null;

      if (selection && selection.rangeCount > 0 && page.contains(selection.anchorNode)) {
        const range = selection.getRangeAt(0);
        range.collapse(false);
        const template = document.createElement("template");
        template.innerHTML = html;
        const nodes = Array.from(template.content.childNodes);
        nodes.forEach((node) => {
          range.insertNode(node);
          if (node instanceof HTMLElement) inserted = node;
        });
        if (nodes.length > 0) {
          range.setStartAfter(nodes[nodes.length - 1]);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
        }
      } else {
        page.insertAdjacentHTML("beforeend", html);
        inserted = page.querySelector(".nz-solve-placeholder, .nz-solve-block:last-of-type");
      }

      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();
      return inserted;
    },
    [beforeProgrammaticEdit, scheduleSave],
  );

  const insertTextAfterSelection = useCallback(
    (text: string) => {
      const page = getPage();
      if (!page) return;

      beforeProgrammaticEdit();
      page.focus();
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0 && page.contains(selection.anchorNode)) {
        const range = selection.getRangeAt(0);
        range.collapse(false);
        const node = document.createTextNode(text);
        range.insertNode(node);
        range.setStartAfter(node);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
      } else {
        page.insertAdjacentText("beforeend", text);
      }

      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();
    },
    [beforeProgrammaticEdit, scheduleSave],
  );

  const insertPlaceholderAfterSelection = useCallback((): HTMLDivElement | null => {
    const page = getPage();
    if (!page) return null;

    beforeProgrammaticEdit();
    page.focus();
    const selection = window.getSelection();
    const placeholder = createSolvePlaceholder();

    if (selection && selection.rangeCount > 0 && page.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.collapse(false);
      placeholder.setAttribute("data-nz-solve-placeholder", "true");
      range.insertNode(placeholder);
      const breakNode = document.createElement("p");
      breakNode.innerHTML = "<br>";
      range.insertNode(breakNode);
      range.setStartAfter(breakNode);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    } else {
      page.appendChild(placeholder);
      page.insertAdjacentHTML("beforeend", "<p></p>");
    }

    if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
    scheduleSave();
    return placeholder;
  }, [beforeProgrammaticEdit, scheduleSave]);

  const positionToolbar = useCallback((rect: DOMRect) => {
    const wrap = pageRef.current?.closest(".nz-sheet-wrap");
    if (!wrap) return;
    const wrapRect = wrap.getBoundingClientRect();
    setSelToolbarPos({
      left: Math.max(0, rect.left - wrapRect.left + window.scrollX),
      top: Math.max(8, rect.top - wrapRect.top + window.scrollY - 46),
      show: true,
    });
  }, []);

  const hideToolbar = useCallback(() => {
    setSelToolbarPos((p) => ({ ...p, show: false }));
    setShowImgTools(false);
    setShowTextTools(false);
    setShowBlockTools(false);
  }, []);

  const showBlockHandle = useCallback((block: HTMLElement) => {
    const handle = blockHandleRef.current;
    const page = getPage();
    if (!handle || !page) return;
    const pageRect = page.getBoundingClientRect();
    const rect = block.getBoundingClientRect();
    handle.style.left = `${rect.left - pageRect.left - 26}px`;
    handle.style.top = `${rect.top - pageRect.top}px`;
    handle.classList.add("show");
  }, []);

  const deselectBlock = useCallback(() => {
    if (selectedBlockRef.current) selectedBlockRef.current.classList.remove("resizable");
    selectedBlockRef.current = null;
    blockHandleRef.current?.classList.remove("show");
    setShowBlockTools(false);
  }, []);

  const selectBlock = useCallback(
    (block: HTMLElement) => {
      if (selectedBlockRef.current && selectedBlockRef.current !== block) deselectBlock();
      selectedBlockRef.current = block;
      block.classList.add("resizable");
      const page = getPage();
      if (!page) return;
      if (!block.classList.contains("free-block")) {
        const pageRect = page.getBoundingClientRect();
        const blockRect = block.getBoundingClientRect();
        block.dataset.pendingLeft = `${blockRect.left - pageRect.left}px`;
        block.dataset.pendingTop = `${blockRect.top - pageRect.top}px`;
        block.dataset.pendingWidth = `${blockRect.width}px`;
      }
      showBlockHandle(block);
      setShowBlockTools(true);
      setShowImgTools(false);
      setShowTextTools(false);
      positionToolbar(block.getBoundingClientRect());
    },
    [deselectBlock, showBlockHandle, positionToolbar],
  );

  const removeImageWatermarkOverlay = (img: HTMLImageElement) => {
    const overlay = img.nextElementSibling;
    if (overlay?.classList.contains("watermark-text-overlay")) overlay.remove();
  };

  const deleteSelected = useCallback(() => {
    const page = pageRef.current;
    if (!page) return;

    beforeProgrammaticEdit();

    if (selectedImgRef.current) {
      removeImageWatermarkOverlay(selectedImgRef.current);
      selectedImgRef.current.remove();
      selectedImgRef.current = null;
    } else if (selectedBlockRef.current) {
      const block = selectedBlockRef.current;
      const removeEl =
        block.classList.contains("sched-block")
          ? block
          : (block.closest(".sched-block") as HTMLElement | null) ?? block;
      removeEl.remove();
      deselectBlock();
    } else {
      page.focus();
      document.execCommand("delete");
    }

    hideToolbar();
    lastSnapshotRef.current = page.innerHTML;
    scheduleSave();
  }, [beforeProgrammaticEdit, deselectBlock, hideToolbar, scheduleSave]);

  const selAction = useCallback(
    (type: "copy" | "cut") => {
      if (selectedImgRef.current) {
        const img = selectedImgRef.current;
        void navigator.clipboard.writeText(img.outerHTML).catch(() => {});
        if (type === "cut") {
          removeImageWatermarkOverlay(img);
          img.remove();
          selectedImgRef.current = null;
          hideToolbar();
          scheduleSave();
        }
        return;
      }
      beforeProgrammaticEdit();
      document.execCommand(type);
      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();
    },
    [beforeProgrammaticEdit, hideToolbar, scheduleSave],
  );

  const selBigger = useCallback(() => {
    if (selectedImgRef.current) {
      const img = selectedImgRef.current;
      const w = img.clientWidth || 140;
      img.style.width = `${Math.round(w * 1.2)}px`;
      img.style.height = "auto";
      scheduleSave();
      return;
    }
    beforeProgrammaticEdit();
    wrapSelectionFontSize(1.2);
    if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
    scheduleSave();
  }, [beforeProgrammaticEdit, scheduleSave]);

  const selSmaller = useCallback(() => {
    if (selectedImgRef.current) {
      const img = selectedImgRef.current;
      const w = img.clientWidth || 140;
      img.style.width = `${Math.max(20, Math.round(w * 0.8))}px`;
      img.style.height = "auto";
      scheduleSave();
      return;
    }
    beforeProgrammaticEdit();
    wrapSelectionFontSize(0.8);
    if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
    scheduleSave();
  }, [beforeProgrammaticEdit, scheduleSave]);

  const toggleWatermark = useCallback(() => {
    const img = selectedImgRef.current;
    if (!img) return;

    if (img.classList.contains("is-watermarked")) {
      img.classList.remove("is-watermarked");
      img.style.opacity = "1";
      removeImageWatermarkOverlay(img);
      setWatermarkBtnLabel("💧 Watermark");
      scheduleSave();
      return;
    }

    const opacityInput = prompt("Watermark transparency (1 = solid, 0.1 = very faint):", "0.35");
    if (opacityInput === null) return;
    const opacity = Math.min(1, Math.max(0.05, Number.parseFloat(opacityInput) || 0.35));
    img.style.opacity = String(opacity);
    img.classList.add("is-watermarked");
    setWatermarkBtnLabel("💧 Remove Watermark");

    const text = prompt("Optional watermark text over the image (leave blank for none):", "");
    if (text) {
      removeImageWatermarkOverlay(img);
      const overlay = document.createElement("div");
      overlay.className = "watermark-text-overlay";
      overlay.textContent = text;
      overlay.style.position = "absolute";
      overlay.style.left = img.style.left;
      overlay.style.top = img.style.top;
      overlay.style.width = `${img.offsetWidth}px`;
      overlay.style.height = `${img.offsetHeight}px`;
      overlay.style.display = "flex";
      overlay.style.alignItems = "center";
      overlay.style.justifyContent = "center";
      overlay.style.color = "rgba(0,0,0,0.4)";
      overlay.style.fontSize = "20px";
      overlay.style.fontWeight = "bold";
      overlay.style.pointerEvents = "none";
      overlay.style.transform = "rotate(-25deg)";
      overlay.style.textAlign = "center";
      img.insertAdjacentElement("afterend", overlay);
    }

    scheduleSave();
  }, [scheduleSave]);

  const makeDraggable = useCallback((img: HTMLImageElement) => {
    let offX = 0;
    let offY = 0;
    let dragging = false;
    let dragSnapshotTaken = false;

    img.addEventListener("mousedown", (e) => {
      if (img.classList.contains("locked")) return;
      dragging = true;
      dragSnapshotTaken = false;
      const rect = img.getBoundingClientRect();
      offX = e.clientX - rect.left;
      offY = e.clientY - rect.top;
      e.preventDefault();
    });

    const onMove = (e: MouseEvent) => {
      if (!dragging) return;
      if (!dragSnapshotTaken) {
        beforeProgrammaticEdit();
        dragSnapshotTaken = true;
      }
      const page = getPage();
      if (!page) return;
      const pageRect = page.getBoundingClientRect();
      const newLeft = Math.max(0, e.clientX - pageRect.left - offX);
      const newTop = Math.max(0, e.clientY - pageRect.top - offY);
      img.style.left = `${newLeft}px`;
      img.style.top = `${newTop}px`;
    };

    const onUp = () => {
      if (dragging && dragSnapshotTaken && pageRef.current) {
        lastSnapshotRef.current = pageRef.current.innerHTML;
        scheduleSave();
      }
      dragging = false;
      dragSnapshotTaken = false;
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [beforeProgrammaticEdit, scheduleSave]);

  const reattachImages = useCallback(() => {
    const page = getPage();
    if (!page) return;
    page.querySelectorAll("img.emblem-free").forEach((img) => makeDraggable(img as HTMLImageElement));
  }, [makeDraggable]);

  const undo = useCallback(() => {
    const page = pageRef.current;
    if (!page || undoStackRef.current.length === 0) return;

    isRestoringRef.current = true;
    redoStackRef.current.push(page.innerHTML);
    const previous = undoStackRef.current.pop()!;
    page.innerHTML = previous;
    lastSnapshotRef.current = previous;
    reattachImages();
    isRestoringRef.current = false;
    scheduleSave();
  }, [reattachImages, scheduleSave]);

  const redo = useCallback(() => {
    const page = pageRef.current;
    if (!page || redoStackRef.current.length === 0) return;

    isRestoringRef.current = true;
    undoStackRef.current.push(page.innerHTML);
    const next = redoStackRef.current.pop()!;
    page.innerHTML = next;
    lastSnapshotRef.current = next;
    reattachImages();
    isRestoringRef.current = false;
    scheduleSave();
  }, [reattachImages, scheduleSave]);

  const runPageCommand = useCallback(
    (command: string, value?: string) => {
      const page = getPage();
      if (!page) return;
      beforeProgrammaticEdit();
      page.focus();
      document.execCommand(command, false, value);
      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();
    },
    [beforeProgrammaticEdit, scheduleSave],
  );

  const insertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const page = getPage();
      if (!page) return;
      beforeProgrammaticEdit();
      const img = document.createElement("img");
      img.src = ev.target?.result as string;
      img.className = "emblem-free";
      img.style.left = "40px";
      img.style.top = "40px";
      img.style.width = "140px";
      page.appendChild(img);
      makeDraggable(img);
      lastSnapshotRef.current = page.innerHTML;
      scheduleSave();
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const insertSchedule = () => {
    const heading = prompt('Schedule heading (e.g. "My Weekly Schedule"):', "My Schedule") || "My Schedule";
    const id = `sched_${Date.now()}`;
    const html = `
  <div class="sched-block">
    <h3 contenteditable="true" style="margin:18px 0 8px;">${escapeHtml(heading)}</h3>
    <div class="sched-controls" contenteditable="false" data-target="${id}">
      <button type="button" data-sched="add-row" data-id="${id}">+ Row</button>
      <button type="button" data-sched="remove-row" data-id="${id}">- Row</button>
      <button type="button" data-sched="add-col" data-id="${id}">+ Column</button>
      <button type="button" data-sched="remove-col" data-id="${id}">- Column</button>
    </div>
    <table class="grid schedule" id="${id}">
      <thead><tr><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th></tr></thead>
      <tbody>
        <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
        <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
        <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
        <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
        <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
      </tbody>
    </table>
  </div><p></p>`;
    beforeProgrammaticEdit();
    getPage()?.focus();
    document.execCommand("insertHTML", false, html);
    window.setTimeout(() => {
      const tbl = document.getElementById(id);
      tbl?.querySelectorAll("td,th").forEach((c) => c.setAttribute("contenteditable", "true"));
      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();
    }, 0);
  };

  const handlePageClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const schedBtn = target.closest("[data-sched]") as HTMLElement | null;
    if (schedBtn) {
      e.preventDefault();
      const action = schedBtn.dataset.sched;
      const id = schedBtn.dataset.id;
      if (!id) return;
      const tbl = document.getElementById(id);
      if (!tbl) return;
      beforeProgrammaticEdit();
      if (action === "add-row") {
        const tbody = tbl.querySelector("tbody");
        const colCount = tbl.querySelector("tr")?.children.length ?? 0;
        const tr = document.createElement("tr");
        for (let i = 0; i < colCount; i++) {
          const td = document.createElement("td");
          td.innerHTML = "&nbsp;";
          td.setAttribute("contenteditable", "true");
          tr.appendChild(td);
        }
        tbody?.appendChild(tr);
      } else if (action === "remove-row") {
        const tbody = tbl.querySelector("tbody");
        if (tbody && tbody.rows.length > 1) tbody.deleteRow(-1);
      } else if (action === "add-col") {
        const headRow = tbl.querySelector("thead tr");
        const th = document.createElement("th");
        th.innerHTML = "&nbsp;";
        th.setAttribute("contenteditable", "true");
        headRow?.appendChild(th);
        tbl.querySelectorAll("tbody tr").forEach((row) => {
          const td = document.createElement("td");
          td.innerHTML = "&nbsp;";
          td.setAttribute("contenteditable", "true");
          row.appendChild(td);
        });
      } else if (action === "remove-col") {
        const headRow = tbl.querySelector("thead tr") as HTMLTableRowElement | null;
        if (headRow && headRow.children.length <= 1) return;
        headRow?.deleteCell(-1);
        tbl.querySelectorAll("tbody tr").forEach((row) => {
          if (row.children.length > 0) (row as HTMLTableRowElement).deleteCell(-1);
        });
      }
      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();
      return;
    }

    if (target.tagName === "IMG") {
      const img = target as HTMLImageElement;
      deselectBlock();
      selectedImgRef.current?.classList.remove("selected-img");
      selectedImgRef.current = img;
      img.classList.add("selected-img");
      setShowImgTools(true);
      setShowBlockTools(false);
      setShowTextTools(false);
      setLockBtnLabel(img.classList.contains("locked") ? "🔒 Unfix" : "🔓 Fix in Place");
      setWatermarkBtnLabel(img.classList.contains("is-watermarked") ? "💧 Remove Watermark" : "💧 Watermark");
      positionToolbar(img.getBoundingClientRect());
      return;
    }

    selectedImgRef.current?.classList.remove("selected-img");
    selectedImgRef.current = null;
    setShowImgTools(false);

    const schedBlock = target.closest(".sched-block") as HTMLElement | null;
    const block =
      schedBlock ??
      (target.closest(".nz-solve-block, table.grid") as HTMLElement | null);
    if (block && pageRef.current?.contains(block)) {
      selectBlock(block);
      return;
    }

    deselectBlock();
  };

  const insertDiagramAfter = useCallback(
    async (topic: string, afterEl?: HTMLElement | null) => {
      const page = getPage();
      if (!page) return;

      beforeProgrammaticEdit();
      const loadingDiv = document.createElement("div");
      loadingDiv.className = "nz-diagram-block";
      loadingDiv.style.fontStyle = "italic";
      loadingDiv.style.color = "#6b7280";
      loadingDiv.style.margin = "8px 0";
      loadingDiv.textContent = "📊 Drawing a diagram…";

      if (afterEl?.parentNode) {
        afterEl.parentNode.insertBefore(loadingDiv, afterEl.nextSibling);
      } else {
        page.appendChild(loadingDiv);
      }

      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();

      try {
        const svg = await requestNzDiagramSvg(topic);
        loadingDiv.style.fontStyle = "normal";
        loadingDiv.style.color = "inherit";
        loadingDiv.innerHTML = svg;
        loadingDiv.setAttribute("contenteditable", "false");
        loadingDiv.style.border = "1px solid #dde3ec";
        loadingDiv.style.borderRadius = "6px";
        loadingDiv.style.padding = "10px";
        loadingDiv.style.maxWidth = "600px";
      } catch (err) {
        loadingDiv.textContent =
          err instanceof Error ? `⚠️ ${err.message}` : "⚠️ Could not generate a diagram for this.";
      }

      if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
      scheduleSave();
    },
    [beforeProgrammaticEdit, scheduleSave],
  );

  const standaloneDiagram = useCallback(async () => {
    const sel = window.getSelection();
    let topic = sel && !sel.isCollapsed ? sel.toString().trim() : "";
    if (!topic) {
      topic = prompt("What should the diagram explain?")?.trim() ?? "";
    }
    if (!topic) return;

    setDiagramBusy(true);
    const page = getPage();
    page?.focus();
    const anchor = page?.querySelector(":focus") as HTMLElement | null;
    await insertDiagramAfter(topic, anchor ?? page?.lastElementChild as HTMLElement | null);
    setDiagramBusy(false);
  }, [insertDiagramAfter]);

  const evalArithmetic = (text: string, requireOperator = false) =>
    evaluateNzArithmetic(text, requireOperator);

  const resolveSolveQuestion = useCallback(() => {
    const typed = solveInput.trim();
    if (typed) return typed;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return sel.toString().trim();
    return "";
  }, [solveInput]);

  const runAiSolve = useCallback(
    async (question: string, placeholder: HTMLElement | null, withDiagram = false) => {
      try {
        const answer = await requestNzSolveAnswer(question);
        if (placeholder && placeholder.isConnected) {
          fillSolvePlaceholder(placeholder, answer);
          if (withDiagram) await insertDiagramAfter(question, placeholder);
        } else {
          insertHtmlAtCursor(formatSolveBlockHtml(answer));
          if (withDiagram) {
            const block = pageRef.current?.querySelector(".nz-solve-block:last-of-type") as HTMLElement | null;
            if (block) await insertDiagramAfter(question, block);
          }
        }
        setCalcDisplay("See answer below");
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not reach the solver right now. Please try again.";
        if (placeholder && placeholder.isConnected) {
          placeholder.textContent = `⚠️ ${message}`;
          placeholder.style.color = "#b45309";
          if (message.includes("not configured")) setShowApiKeyPanel(true);
        } else {
          insertHtmlAtCursor(formatSolveBlockHtml(message));
        }
      } finally {
        setSolveBusy(false);
        setWantDiagram(false);
        if (pageRef.current) lastSnapshotRef.current = pageRef.current.innerHTML;
        scheduleSave();
      }
    },
    [insertDiagramAfter, insertHtmlAtCursor, scheduleSave],
  );

  const nzSolveFromSelection = useCallback(
    async (question: string) => {
      setCalcOpen(true);
      setSolveInput(question);
      setSolveBusy(true);
      const placeholder = insertPlaceholderAfterSelection();
      setSolveInput("");
      await runAiSolve(question, placeholder, wantDiagram);
    },
    [insertPlaceholderAfterSelection, runAiSolve, wantDiagram],
  );

  const tryAutoCalculate = useCallback(() => {
    const page = pageRef.current;
    const sel = window.getSelection();
    if (!page || !sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const text = sel.toString().trim();
    if (!text) return;

    if (isPureArithmeticQuestion(text)) {
      const result = evalArithmetic(text, true);
      if (result !== null) {
        const formatted = formatNzArithmeticResult(result);
        setCalcOpen(true);
        setCalcDisplay(formatted);
        calcExprRef.current = formatted;
        insertTextAfterSelection(` = ${formatted}`);
        return;
      }
    }

    if (looksLikeNzQuestion(text)) {
      void nzSolveFromSelection(text);
    }
  }, [evalArithmetic, insertTextAfterSelection, nzSolveFromSelection]);

  const nzSolve = async () => {
    const question = resolveSolveQuestion();
    if (!question) {
      alert("Type a question in the Nz-Solve box, or highlight a question on the sheet first.");
      return;
    }

    if (isPureArithmeticQuestion(question)) {
      const result = evalArithmetic(question, true);
      if (result !== null) {
        const formatted = formatNzArithmeticResult(result);
        setCalcDisplay(formatted);
        calcExprRef.current = formatted;
        insertHtmlAtCursor(formatArithmeticBlockHtml(question, formatted));
        setSolveInput("");
        return;
      }
    }

    setSolveBusy(true);
    const placeholder = insertPlaceholderAfterSelection();
    setSolveInput("");
    await runAiSolve(question, placeholder, wantDiagram);
  };

  const handlePageKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === "Delete" || e.key === "Backspace") && selectedImgRef.current) {
      e.preventDefault();
      deleteSelected();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "c" || e.key.toLowerCase() === "x")) {
      window.setTimeout(() => tryAutoCalculate(), 0);
    }
  };

  const calcPress = (k: string) => {
    if (k === "C") {
      calcExprRef.current = "";
      setCalcDisplay("0");
      return;
    }
    if (k === "=") {
      const result = evalArithmetic(calcExprRef.current, false);
      if (result !== null) {
        const formatted = formatNzArithmeticResult(result);
        setCalcDisplay(formatted);
        calcExprRef.current = formatted;
      } else {
        setCalcDisplay("Error");
        calcExprRef.current = "";
      }
      return;
    }
    if (calcDisplay === "0" || calcDisplay === "Error") {
      calcExprRef.current = k;
      setCalcDisplay(k);
      return;
    }
    calcExprRef.current += k;
    setCalcDisplay(calcExprRef.current);
  };

  const calcKeys = ["7", "8", "9", "/", "4", "5", "6", "*", "1", "2", "3", "-", "0", ".", "=", "+", "C"];

  const calcPanel = (
    <div className={`nz-sheet-calc-box ${calcOpen ? "show" : ""}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="font-bold tracking-wide">Nz-Solve</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="text-xs text-white/70 hover:text-white"
            title="AI settings"
            onClick={() => setShowApiKeyPanel((v) => !v)}
          >
            ⚙ AI key
          </button>
          <button type="button" className="text-white/70 hover:text-white" onClick={() => setCalcOpen(false)}>
            ✕
          </button>
        </div>
      </div>
      {showApiKeyPanel && (
        <div className="mb-3 rounded-md border border-[#28406e] bg-[#16294d] p-2">
          <p className="mb-2 text-[11px] leading-relaxed text-slate-300">
            Nz-Solve needs an Anthropic API key for theory and word problems. Get one at{" "}
            <a href="https://console.anthropic.com/" target="_blank" rel="noreferrer" className="text-[#1fc8d4] underline">
              console.anthropic.com
            </a>
            . Stored only in this browser.
          </p>
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="sk-ant-api03-..."
            className="mb-2 w-full rounded-md border-none p-2 text-sm text-slate-900"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={saveApiKey}
              className="flex-1 rounded-md bg-[#1fc8d4] py-1.5 text-xs font-bold text-[#0b1f3a]"
            >
              Save key
            </button>
            <button
              type="button"
              onClick={() => {
                setApiKeyInput("");
                saveStoredAnthropicApiKey("");
                setAiKeyReady(false);
              }}
              className="rounded-md border border-[#28406e] px-3 py-1.5 text-xs text-slate-200"
            >
              Clear
            </button>
          </div>
        </div>
      )}
      {!aiKeyReady && !showApiKeyPanel && (
        <p className="mb-2 rounded-md bg-amber-900/40 px-2 py-1.5 text-[11px] text-amber-100">
          ⚠ AI not configured — click ⚙ AI key above to add your Anthropic key.
        </p>
      )}
      <input type="text" readOnly value={calcDisplay} />
      <div className="nz-sheet-calc-grid">
        {calcKeys.map((k) => (
          <button key={k} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => calcPress(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="mt-2 border-t border-[#28406e] pt-2">
        <textarea
          value={solveInput}
          onChange={(e) => setSolveInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              nzSolve();
            }
          }}
          placeholder="Or type/paste any question (math, theory, word problem, logic)…"
          className="w-full min-h-[54px] rounded-md border-none p-2 text-sm text-slate-900 resize-y"
          disabled={solveBusy}
        />
        <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={wantDiagram}
            onChange={(e) => setWantDiagram(e.target.checked)}
            disabled={solveBusy}
          />
          📊 Also draw a diagram
        </label>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => void nzSolve()}
          disabled={solveBusy}
          className="mt-2 w-full rounded-md bg-[#1fc8d4] py-2 font-bold text-[#0b1f3a] disabled:opacity-60"
        >
          {solveBusy ? "⏳ Solving…" : "✨ Solve"}
        </button>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-300/80">
          Highlight a question on the sheet and press Ctrl+C or Ctrl+X — Nz-Solve writes the answer right under it.
        </p>
      </div>
    </div>
  );

  useEffect(() => {
    const onSelectionChange = () => {
      if (selectedImgRef.current || selectedBlockRef.current) return;
      const page = pageRef.current;
      const sel = window.getSelection();
      if (!page || !sel || sel.isCollapsed || sel.rangeCount === 0 || !sel.anchorNode || !page.contains(sel.anchorNode)) {
        setShowTextTools(false);
        if (!showImgTools && !showBlockTools) {
          setSelToolbarPos((p) => ({ ...p, show: false }));
        }
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      setShowTextTools(true);
      setShowImgTools(false);
      setShowBlockTools(false);
      positionToolbar(rect);
    };

    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, [positionToolbar, showBlockTools, showImgTools]);

  useEffect(() => {
    const handle = blockHandleRef.current;
    if (!handle) return;
    let dragging = false;
    let dragSnapshotTaken = false;
    let offX = 0;
    let offY = 0;

    const onDown = (e: MouseEvent) => {
      const block = selectedBlockRef.current;
      const page = getPage();
      if (!block || !page) return;
      dragging = true;
      dragSnapshotTaken = false;
      e.preventDefault();
      if (!block.classList.contains("free-block")) {
        block.style.width = block.dataset.pendingWidth || `${block.getBoundingClientRect().width}px`;
        block.style.left = block.dataset.pendingLeft ?? "0px";
        block.style.top = block.dataset.pendingTop ?? "0px";
        block.classList.add("free-block");
      }
      const blockRect = block.getBoundingClientRect();
      offX = e.clientX - blockRect.left;
      offY = e.clientY - blockRect.top;
    };

    const onMove = (e: MouseEvent) => {
      if (!dragging || !selectedBlockRef.current) return;
      if (!dragSnapshotTaken) {
        beforeProgrammaticEdit();
        dragSnapshotTaken = true;
      }
      const page = getPage();
      if (!page) return;
      const pageRect = page.getBoundingClientRect();
      const newLeft = Math.max(0, e.clientX - pageRect.left - offX);
      const newTop = Math.max(0, e.clientY - pageRect.top - offY);
      selectedBlockRef.current.style.left = `${newLeft}px`;
      selectedBlockRef.current.style.top = `${newTop}px`;
      showBlockHandle(selectedBlockRef.current);
    };

    const onUp = () => {
      if (dragging && dragSnapshotTaken && pageRef.current) {
        lastSnapshotRef.current = pageRef.current.innerHTML;
        scheduleSave();
      }
      dragging = false;
      dragSnapshotTaken = false;
    };

    handle.addEventListener("mousedown", onDown);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      handle.removeEventListener("mousedown", onDown);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, [beforeProgrammaticEdit, scheduleSave, showBlockHandle]);

  useEffect(() => {
    const page = getPage();
    if (!page) return;
    page.querySelectorAll("img.emblem-free").forEach((img) => makeDraggable(img as HTMLImageElement));
  }, [sheetKey, makeDraggable]);

  return (
    <div className="nz-sheet-root rounded-xl border border-slate-700">
      <div className="nz-sheet-toolbar">
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={undo}>⟲ Back</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={redo}>⟳ Forward</button>
        <div className="sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runPageCommand("bold")}><b>B</b></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runPageCommand("italic")}><i>I</i></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runPageCommand("underline")}><u>U</u></button>
        <select defaultValue="" onChange={(e) => e.target.value && runPageCommand("fontName", e.target.value)} title="Font style">
          <option value="">Font</option>
          {NZ_SHEET_FONTS.map((font) => (
            <option key={font.value} value={font.value} style={{ fontFamily: font.value }}>
              {font.label}
            </option>
          ))}
        </select>
        <select defaultValue="" onChange={(e) => runPageCommand("fontSize", e.target.value)}>
          <option value="">Size</option>
          <option value="2">Small</option>
          <option value="3">Normal</option>
          <option value="5">Large</option>
          <option value="7">Huge</option>
        </select>
        <input type="color" title="Text color" onInput={(e) => runPageCommand("foreColor", e.currentTarget.value)} />
        <div className="sep" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runPageCommand("justifyLeft")}>⬅</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runPageCommand("justifyCenter")}>↔</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runPageCommand("justifyRight")}>➡</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => runPageCommand("insertUnorderedList")}>• List</button>
        <div className="sep" />
        <label>
          🖼 Add Emblem (drag anywhere)
          <input ref={fileRef} type="file" accept="image/*" onChange={insertImage} />
        </label>
        <button type="button" onClick={insertSchedule}>📅 Add Schedule</button>
        <button type="button" onClick={() => setCalcOpen((v) => !v)}>🧮 Nz-Solve</button>
        <button
          type="button"
          disabled={diagramBusy}
          onClick={() => void standaloneDiagram()}
        >
          📊 Diagram
        </button>
        <div className="sep" />
        <button type="button" onClick={() => window.print()}>🖨 Print / Save PDF</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={deleteSelected}>
          🗑 Delete Selected
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Clear the whole page?")) {
              beforeProgrammaticEdit();
              if (pageRef.current) {
                pageRef.current.innerHTML = "";
                lastSnapshotRef.current = "";
              }
              scheduleSave();
            }
          }}
        >
          🗑 Clear All
        </button>
      </div>

      <div className="nz-sheet-wrap">
        <div
          ref={pageRef}
          className="nz-sheet-page"
          contentEditable
          suppressContentEditableWarning
          onInput={handlePageInput}
          onKeyDown={handlePageKeyDown}
          onClick={handlePageClick}
        />
        <div
          ref={blockHandleRef}
          className="nz-sheet-block-handle"
          title="Drag block"
        >
          ✥
        </div>
        <div
          ref={selToolbarRef}
          className={`nz-sheet-sel-toolbar ${selToolbarPos.show ? "show" : ""}`}
          style={{ left: selToolbarPos.left, top: selToolbarPos.top }}
        >
          {(showTextTools || showImgTools) && (
            <select
              defaultValue=""
              className="nz-sheet-sel-font"
              onChange={(e) => e.target.value && runPageCommand("fontName", e.target.value)}
            >
              <option value="">Font</option>
              {NZ_SHEET_FONTS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          )}
          {showImgTools && (
            <>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => {
                const img = selectedImgRef.current;
                if (!img) return;
                img.classList.toggle("locked");
                setLockBtnLabel(img.classList.contains("locked") ? "🔒 Unfix" : "🔓 Fix in Place");
              }}>
                {lockBtnLabel}
              </button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={toggleWatermark}>
                {watermarkBtnLabel}
              </button>
            </>
          )}
          {(showTextTools || showImgTools) && (
            <>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => selAction("copy")}>📋 Copy</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => selAction("cut")}>✂ Cut</button>
              {!showImgTools && (
                <input type="color" onInput={(e) => runPageCommand("foreColor", e.currentTarget.value)} />
              )}
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={selBigger}>A+ Bigger</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={selSmaller}>A- Smaller</button>
            </>
          )}
          {(showImgTools || showBlockTools || showTextTools) && (
            <button type="button" className="delete-btn" onMouseDown={(e) => e.preventDefault()} onClick={deleteSelected}>
              🗑 Delete
            </button>
          )}
        </div>
      </div>

      {calcMounted && typeof document !== "undefined" ? createPortal(calcPanel, document.body) : null}
    </div>
  );
}
