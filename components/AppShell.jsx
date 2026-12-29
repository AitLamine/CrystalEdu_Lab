"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { CS, STRUCTS, CUBIC_STRUCT_KEYS, HEX_PRISM_KEYS, HEX_CORNERS, axisRatioText, latticeVectors, hexPrism as hexPrismAtoms, spaceFillRadii, toCartesian } from '@/lib/structs';
import { STRUCT_NAME_KEY, structText, translate } from '@/lib/translations';
import { SYMMETRY_OPERATIONS, DEFAULT_SYMMETRY_POINT, generateOrbitPoints, getEffectiveOperation, isNonNegativeSide } from '@/lib/symmetryOperations';
import * as Miller from '@/lib/miller';
import { parseView, formatView } from '@/lib/viewLink';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import FeedbackModal from '@/components/FeedbackModal';
import HelpDialog from '@/components/HelpDialog';
import StructControls from '@/components/StructControls';
import MillerControls from '@/components/MillerControls';
import GalleryControls from '@/components/GalleryControls';
import MobileNav from '@/components/MobileNav';
import MobileDrawer from '@/components/MobileDrawer';
import SymmetryControls, { StereographicProjection } from '@/components/SymmetryControls';

// ─── Constants ────────────────────────────────────────────────────────────────
// Upper bound on custom supercell repeat counts per axis (Structure/Miller
// tabs) — large values create one mesh per atom per cell with no
// instancing, so raising this trades a smoother "unlimited" feel for a
// real risk of freezing the tab/crashing on weaker devices.
// Keep this in sync with the maxReps default in CellRepeatControl.jsx.
const MAX_CELL_REPS = 5;

// Cell edges: a blue that stays readable on the dark and on the light background.
const EDGE_COLOR = 0x6074dc;

// For these two operations specifically, the 3D Cylinder View's
// cross-section-normal axis is deliberately displayed as z instead of the
// operation's own rotation axis (y) — a presentation choice for a clearer
// schematic, independent of the underlying math: the actual
// rotation/mirror still correctly happens around y via `selectedAxis`,
// only where atoms/markers land on the schematic cylinder's rim changes.
const CYLINDER_AXIS_DISPLAY_OVERRIDE = { '2//Oy': 'c', '2̄//Oy': 'c' };
function getDisplayCylinderAxis(operationKey, axis) {
  return CYLINDER_AXIS_DISPLAY_OVERRIDE[operationKey] || axis || 'c';
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function worldPos(f, ox, oy, oz, s) {
  if (s.lv) {
    const [a1, a2, a3] = s.lv;
    return new THREE.Vector3(
      f[0]*a1[0] + f[1]*a2[0] + f[2]*a3[0] - 0.5*(a1[0]+a2[0]+a3[0]) + ox,
      f[0]*a1[1] + f[1]*a2[1] + f[2]*a3[1] - 0.5*(a1[1]+a2[1]+a3[1]) + oy,
      f[0]*a1[2] + f[1]*a2[2] + f[2]*a3[2] - 0.5*(a1[2]+a2[2]+a3[2]) + oz
    );
  }
  const ax = s.ax||1, ay = s.ay||1, az = s.az||1;
  return new THREE.Vector3(
    f[0]*CS*ax - 0.5*CS*ax + ox,
    f[1]*CS*ay - 0.5*CS*ay + oy,
    f[2]*CS*az - 0.5*CS*az + oz
  );
}

// Lengths in units of a: exact form for cubic lattices, "a√3 = 1.732 a".
function lengthText(squared, value, inverse) {
  const root = Math.sqrt(squared);
  if (!Number.isInteger(squared)) return `${value.toFixed(3)} a`;
  if (Number.isInteger(root)) return inverse ? (root === 1 ? 'a' : `a/${root} = ${value.toFixed(3)} a`) : (root === 1 ? 'a' : `${root}a`);
  return `${inverse ? `a/√${squared}` : `a√${squared}`} = ${value.toFixed(3)} a`;
}

// ─── AppShell ─────────────────────────────────────────────────────────────────
export default function AppShell() {
  // ── UI State ──
  const [currentTab, setCurrentTab]       = useState('struct'); // Initialize current tab state
  const [tabSwitchKey, setTabSwitchKey]   = useState(0); // Force re-renders on tab switch
  const [lang, setLang]                   = useState('en');
  const [theme, setTheme]                 = useState('dark');
  const [isCompactMode, setIsCompactMode] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const [sidebarOpen, setSidebarOpen]     = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen]   = useState(false);
  const [helpOpen, setHelpOpen]           = useState(false);
  const [linkState, setLinkState]         = useState('idle'); // 'idle' | 'done' | 'failed'
  // True once the saved preferences and the address have been read: nothing is
  // saved before that, otherwise the default values would replace them.
  const [prefsReady, setPrefsReady]       = useState(false);
  const [showSymmetryPanel, setShowSymmetryPanel] = useState(true);
  const [projectionZoom, setProjectionZoom] = useState(1);
  const [autoRot, setAutoRot]             = useState(true);

  // ── Structure controls ──
    const [structKey, setStructKey]         = useState('sc'); // Initialize structure key state
  // Per-axis supercell repeat counts (a/x, b/y, c/z) — shared between the
  // Structure and Miller tabs, same as before this became an object instead
  // of a single N applied to all three axes.
  const [cellSize, setCellSizeState]      = useState({ x: 1, y: 1, z: 1 });
  const [cellSizeMode, setCellSizeMode]   = useState('preset'); // 'preset' | 'custom'
  const [showBonds, setShowBonds]         = useState(true);
  const [renderMode, setRenderMode]       = useState('bs');
  const [hexPrism, setHexPrism]           = useState(false); // hexagonal prism (3 cells) in place of one cell

  // ── Miller controls ──
  const [millerSub, setMillerSub]         = useState('dir');
  const [millerLattice, setMillerLattice] = useState('sc');
  const [millerFamily, setMillerFamily]   = useState(false); // false: one plane, true: all parallel planes
  const [millerOrigin, setMillerOrigin]   = useState([0,0,0]);
  const [millerOriginMode, setMillerOriginMode] = useState('preset'); // 'preset' | 'custom' (fractional)
  const [millerU, setMillerU]             = useState(1);
  const [millerV, setMillerV]             = useState(0);
  const [millerW, setMillerW]             = useState(0);
  const [millerH, setMillerH]             = useState(1);
  const [millerK, setMillerK]             = useState(0);
  const [millerL, setMillerL]             = useState(0);

  // ── Gallery controls ──
  const [galleryCellSize, setGalleryCellSize] = useState(1);

  // ── Symmetry controls ──
  const [symmetryPoint, setSymmetryPoint] = useState(DEFAULT_SYMMETRY_POINT);
  const [selectedOperation, setSelectedOperation] = useState('1');
  const [selectedAxis, setSelectedAxis] = useState('c'); // single source of truth for which physical axis (a/b/c) the current operation rotates about
  const [operationsLog, setOperationsLog] = useState([]);
  const [stepMode, setStepMode] = useState(false);
  // True right after entering Step-by-Step, before the user has explicitly
  // picked an operation — suppresses the "1" button's active highlight so it
  // doesn't look clicked when only the default point is being shown.
  const [stepFreshEntry, setStepFreshEntry] = useState(false);
  // True whenever selectedAxis was set as a side effect of picking an
  // operation (not by explicitly clicking the Rotation Axis picker) — the
  // two subsections stay visually independent: picking an operation never
  // lights up an x/y/z button, and using the axis picker never lights up a
  // Select Operation button.
  const [axisAutoSynced, setAxisAutoSynced] = useState(true);
  
  // ── New symmetry feature: manual step-by-step construction ──
  const [currentBasePoint, setCurrentBasePoint] = useState(DEFAULT_SYMMETRY_POINT);
  const [savedAtoms, setSavedAtoms] = useState([]);
  const [previewAtom, setPreviewAtom] = useState(null);
  const [selectedAngle, setSelectedAngle] = useState(120);
  const [angleMode, setAngleMode] = useState('preset');
  const [motionIndicators, setMotionIndicators] = useState([]);
  const [animationSpeed, setAnimationSpeed] = useState('normal'); // 'slow', 'normal', 'fast'

  // ── Three.js refs ──
  const vpRef         = useRef(null);   // viewport div
  const vpGalleryRef  = useRef(null);   // gallery div
  const rendererRef   = useRef(null);
  const sceneRef      = useRef(null);
  const cameraRef     = useRef(null);
  const sceneGroupRef = useRef(null);
  const symmetryGuideGroupRef = useRef(null);
  const camQuatRef    = useRef(new THREE.Quaternion());
  const camDistRef    = useRef(14);
  const dragRef       = useRef(false);
  const pinchStartDistRef = useRef(null);
  const pinchStartCamDistRef = useRef(null);
  const lxRef         = useRef(0);
  const lyRef         = useRef(0);
  const autoRotRef    = useRef(true);
  const currentTabRef = useRef('struct');
  const orbitTargetRef= useRef(new THREE.Vector3());
  const rafRef        = useRef(null);
  const resizeObserverRef = useRef(null);
  const axLblXRef     = useRef(null);
  const axLblYRef     = useRef(null);
  const axLblZRef     = useRef(null);
  const axisLabelPts  = useRef({ X:null, Y:null, Z:null });
  const needsRenderRef = useRef(true);  // the scene is drawn again only when something changed
  const lastViewRef   = useRef('');     // structure and size of the last camera reset
  const firstLinkRef  = useRef(null);   // address of the view shown at the start
  
  // ── Symmetry-specific refs ──
  const symmetryAtomMeshesRef = useRef([]);  // Track all added atoms for removal
  const symmetryAnimTokenRef = useRef(0);  // Invalidates in-flight rotation/inversion animations

  // Gallery refs
  const gRendererRef  = useRef(null);
  const galleryItems  = useRef([]);
  const galleryActive = useRef(false);
  const galleryRAF    = useRef(null);

  // Sync autoRot ref with state
  useEffect(() => { autoRotRef.current = autoRot; }, [autoRot]);
  // updateAxisLabels() is also called from the render loop, whose closure is
  // created once at mount ([] deps) and therefore permanently sees whatever
  // `currentTab` was at that moment — reading it through a ref instead keeps
  // every caller (loop included) looking at the live value.
  useEffect(() => { currentTabRef.current = currentTab; }, [currentTab]);

  // Theme, page language
  useEffect(() => {
    if (!prefsReady) return; // until then the script of app/layout.js has set the theme
    document.documentElement.dataset.theme = theme;
    try { window.localStorage.setItem('crystaledu-theme', theme); } catch (e) { /* private window */ }
    if (rendererRef.current) {
      rendererRef.current.setClearColor(theme === 'light' ? 0xf3f6ff : 0x07071a);
    }
    if (gRendererRef.current) {
      gRendererRef.current.setClearColor(theme === 'light' ? 0xe5e8f8 : 0x13133a, 1);
    }
  }, [theme, prefsReady]);

  useEffect(() => { if (prefsReady) document.documentElement.lang = lang; }, [lang, prefsReady]);

  useEffect(() => {
    const handleCompactResize = () => {
      const smallScreen = window.innerWidth < 1024 || window.innerHeight < 720;
      setIsCompactMode(smallScreen);
      if (smallScreen && !isSidebarPinned) {
        setSidebarOpen(false);
      } else if (!smallScreen && !isSidebarPinned) {
        setSidebarOpen(true);
      }
    };

    window.addEventListener('resize', handleCompactResize);
    handleCompactResize();
    return () => window.removeEventListener('resize', handleCompactResize);
  }, [isSidebarPinned]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);

  // ── Three.js init ──────────────────────────────────────────────────────────
  useEffect(() => {
    const vp = vpRef.current;
    if (!vp) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(vp.clientWidth, vp.clientHeight);
    renderer.setClearColor(theme === 'light' ? 0xf3f6ff : 0x07071a);
    vp.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, vp.clientWidth/vp.clientHeight, 0.1, 3000);
    cameraRef.current = camera;

    // Lighting
    scene.add(new THREE.AmbientLight(0x3040a0, 0.8));
    const dl1 = new THREE.DirectionalLight(0xffffff, 1.0); dl1.position.set(6,8,6); scene.add(dl1);
    const dl2 = new THREE.DirectionalLight(0x1133ff, 0.3); dl2.position.set(-5,-4,-5); scene.add(dl2);
    const dl3 = new THREE.DirectionalLight(0x00d4ff, 0.2); dl3.position.set(0,0,10); scene.add(dl3);

    // Structure scene group
    const structureGroup = new THREE.Group();
    scene.add(structureGroup);
    sceneGroupRef.current = structureGroup;

    // Symmetry guide group (cylinder + orbit markers)
    const symmetryGroup = new THREE.Group();
    scene.add(symmetryGroup);
    symmetryGuideGroupRef.current = symmetryGroup;

    // Default orbit (keep enough distance for symmetry cylinder visibility)
    setDefaultOrbit(1.05, 0.55, 24); // adjusted to improve viewport fill in symmetry mode
    applyOrbit();

    // Gallery renderer
    const gRenderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    gRenderer.setPixelRatio(1);
    gRenderer.setClearColor(theme === 'light' ? 0xe5e8f8 : 0x13133a, 1);
    gRenderer.setSize(220, 160);
    gRendererRef.current = gRenderer;

    // Resize handler
    // Resize handler with ResizeObserver for better responsive support.
    // Reads vpRef.current fresh on every call rather than closing over the
    // mount-time `vp` — the Symmetry tab uses a different viewport <div> than
    // the other tabs, and once that swap happens the mount-time node is
    // detached from the DOM (clientWidth/Height read 0), so a stale reference
    // here would silently no-op on every resize while symmetry-related layout
    // changes (hiding the side panel, resizing the window) are in effect.
    const onResize = () => {
      const currentVp = vpRef.current;
      if (!currentVp) return;
      const width = currentVp.clientWidth;
      const height = currentVp.clientHeight;
      if (width <= 0 || height <= 0) return;
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      applyOrbit();
      // Force immediate render after resize
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);
    
    // Add ResizeObserver for responsive updates. The Symmetry tab swaps in a
    // different viewport <div> (vpRef points to a new DOM node), so this observer
    // must be re-targeted on every tab switch — see the effect below.
    const resizeObserver = new ResizeObserver(() => {
      onResize();
    });
    resizeObserver.observe(vp);
    resizeObserverRef.current = resizeObserver;
    
    // Handle orientation changes on mobile
    const onOrientation = () => setTimeout(onResize, 300);
    window.addEventListener('orientationchange', onOrientation);

    // Start render loop
    function loop() {
      rafRef.current = requestAnimationFrame(loop);
      if (currentTabRef.current === 'gallery') return; // the gallery has its own loop
      if (autoRotRef.current && !dragRef.current) {
        const qRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), 0.003);
        camQuatRef.current.premultiply(qRot);
        applyOrbit();
      }
      if (!needsRenderRef.current) return;
      needsRenderRef.current = false;
      renderer.render(scene, camera);
      updateAxisLabels();
    }
    loop();

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientation);
      resizeObserver.disconnect();
      cancelAnimationFrame(rafRef.current);
      renderer.dispose();
      gRenderer.dispose();
      if (vp.contains(renderer.domElement)) vp.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Handle canvas container changes for different tabs ────────────────────
  useEffect(() => {
    const vp = vpRef.current;
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    if (vp && renderer && camera && !vp.contains(renderer.domElement)) {
      // Move the canvas to the current container
      const canvas = renderer.domElement;
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      vp.appendChild(canvas);
    }
    // Re-target the ResizeObserver at whatever container is current and refresh
    // the size immediately: vpRef can point to a different DOM node depending on
    // the tab (the Symmetry tab uses its own viewport <div>), and an observer
    // bound to the previous node never fires again once that node is swapped out,
    // so without this the canvas silently keeps its last known size on tab switch.
    if (vp && renderer && camera) {
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
        resizeObserverRef.current.observe(vp);
      }
      if (vp.clientWidth > 0 && vp.clientHeight > 0) {
        renderer.setSize(vp.clientWidth, vp.clientHeight);
        camera.aspect = vp.clientWidth / vp.clientHeight;
        camera.updateProjectionMatrix();
      }
    }

    if (currentTab === 'symmetry') {
      // Force symmetry view camera distance for full cylinder display
      setDefaultOrbit(1.05, 0.55, 24);
      applyOrbit();
    }
  }, [currentTab]);

  // ── Orbit helpers ──────────────────────────────────────────────────────────
  function setDefaultOrbit(phi, theta, r) {
    camDistRef.current = r;
    const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), theta);
    const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), phi - Math.PI/2);
    camQuatRef.current.copy(qY).multiply(qX);
  }

  // A portrait screen is narrower than high: the camera moves back by the same
  // ratio, so that the cell is not cut on the left and on the right.
  function applyOrbit() {
    const cam = cameraRef.current;
    if (!cam) return;
    needsRenderRef.current = true;
    const distance = camDistRef.current / Math.min(1, cam.aspect);
    const offset = new THREE.Vector3(0, 0, distance).applyQuaternion(camQuatRef.current);
    cam.position.copy(orbitTargetRef.current).add(offset);
    cam.up.copy(new THREE.Vector3(0,1,0).applyQuaternion(camQuatRef.current));
    cam.lookAt(orbitTargetRef.current);
    cam.updateProjectionMatrix();
  }

  function centerOrbitOnScene(targetGroup) {
    const sg = targetGroup || sceneGroupRef.current;
    const cam = cameraRef.current;
    if (!sg || !cam) return;

    const bbox = new THREE.Box3().setFromObject(sg);
    if (bbox.isEmpty()) {
      orbitTargetRef.current.set(0, 0, 0);
      camDistRef.current = Math.max(20, camDistRef.current || 24);
      applyOrbit();
      return;
    }

    const centroid = bbox.getCenter(new THREE.Vector3());
    orbitTargetRef.current.copy(centroid);
    const sphere = bbox.getBoundingSphere(new THREE.Sphere());
    const idealDistance = Math.max(10, sphere.radius * 2.6);
    camDistRef.current = idealDistance;
    applyOrbit();
  }

  function alignGroupToY(fromVec, targetGroup) {
    const sg = targetGroup || sceneGroupRef.current;
    if (!sg) return;
    const up = new THREE.Vector3(0,1,0);
    const src = fromVec.clone().normalize();
    if (src.distanceTo(up) < 0.001) {
      sg.quaternion.identity();
    } else if (src.distanceTo(up.clone().negate()) < 0.001) {
      sg.quaternion.setFromAxisAngle(new THREE.Vector3(1,0,0), Math.PI);
    } else {
      sg.quaternion.setFromUnitVectors(src, up);
    }
  }

  // Turns the view by a horizontal and a vertical angle (mouse, finger, keyboard).
  function turnView(dx, dy) {
    const right = new THREE.Vector3(1,0,0).applyQuaternion(camQuatRef.current);
    const up    = new THREE.Vector3(0,1,0).applyQuaternion(camQuatRef.current);
    const qH = new THREE.Quaternion().setFromAxisAngle(up, -dx);
    const qV = new THREE.Quaternion().setFromAxisAngle(right, -dy);
    camQuatRef.current.premultiply(qH).premultiply(qV);
    applyOrbit();
  }

  // ── Mouse / Touch controls ─────────────────────────────────────────────────
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const el = renderer.domElement;

    const onMouseDown = (e) => { dragRef.current = true; lxRef.current = e.clientX; lyRef.current = e.clientY; };
    const onMouseUp   = () => { dragRef.current = false; };
    const onMouseMove = (e) => {
      if (!dragRef.current) return;
      const dx = (e.clientX - lxRef.current) * 0.007;
      const dy = (e.clientY - lyRef.current) * 0.007;
      lxRef.current = e.clientX; lyRef.current = e.clientY;
      turnView(dx, dy);
    };
    const onWheel = (e) => {
      if (currentTab === 'symmetry') {
        camDistRef.current = Math.max(0.5, Math.min(600, camDistRef.current + e.deltaY * 0.03));
      } else {
        camDistRef.current = Math.max(0.5, Math.min(400, camDistRef.current + e.deltaY * 0.03));
      }
      applyOrbit(); e.preventDefault();
    };
    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        pinchStartDistRef.current = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartCamDistRef.current = camDistRef.current;
        dragRef.current = false;
        return;
      }
      dragRef.current = true;
      lxRef.current = e.touches[0].clientX;
      lyRef.current = e.touches[0].clientY;
    };
    const onTouchEnd   = () => {
      dragRef.current = false;
      pinchStartDistRef.current = null;
      pinchStartCamDistRef.current = null;
    };
    const onTouchMove  = (e) => {
      if (e.touches.length === 2 && pinchStartDistRef.current && pinchStartCamDistRef.current) {
        const currentDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const scale = currentDist / pinchStartDistRef.current;
        const minD = 0.5;
        const maxD = currentTab === 'symmetry' ? 600 : 400;
        camDistRef.current = Math.max(minD, Math.min(maxD, pinchStartCamDistRef.current / scale));
        applyOrbit();
        e.preventDefault();
        return;
      }
      if (!dragRef.current) return;
      const dx = (e.touches[0].clientX - lxRef.current) * 0.007;
      const dy = (e.touches[0].clientY - lyRef.current) * 0.007;
      lxRef.current = e.touches[0].clientX;
      lyRef.current = e.touches[0].clientY;
      turnView(dx, dy);
      e.preventDefault();
    };

    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchmove', onTouchMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab]);

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────
  useEffect(() => {
    const STRUCT_KEYS = Object.keys(STRUCTS);
    const TURN = { ArrowLeft: [-0.12,0], ArrowRight: [0.12,0], ArrowUp: [0,-0.12], ArrowDown: [0,0.12] };
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // browser shortcuts, for example Ctrl+C
      if (['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') { setMobileDrawerOpen(false); return; }
      if (currentTab === 'gallery') return;

      const key = e.key.toLowerCase();
      if (key === 'r') { setAutoRot(v => !v); return; }
      if (e.shiftKey && TURN[e.key]) { turnView(...TURN[e.key]); e.preventDefault(); return; }
      if (e.key === '+' || e.key === '=' || e.key === '-') {
        camDistRef.current = Math.max(0.5, Math.min(400, camDistRef.current * (e.key === '-' ? 1.1 : 1/1.1)));
        applyOrbit();
        return;
      }
      if (currentTab !== 'struct') return;
      if (key === 'b') setShowBonds(v => !v);
      if (key === 'c') setRenderMode(v => v === 'bs' ? 'cpk' : 'bs');
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const step = e.key === 'ArrowRight' ? 1 : STRUCT_KEYS.length-1;
        setStructKey(k => STRUCT_KEYS[(STRUCT_KEYS.indexOf(k)+step) % STRUCT_KEYS.length]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab]);

  // ── Update symmetry scene when motion indicators change ───────────────────
  useEffect(() => {
    if (currentTab === 'symmetry') {
      updateSymmetryScene(selectedOperation, symmetryPoint);
    }
    // updateSymmetryScene is a plain function recreated every render; depending on it
    // would re-run this effect on every render regardless of the values below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motionIndicators, selectedOperation, symmetryPoint, currentTab, savedAtoms, currentBasePoint]);

  // ── Axis Labels ────────────────────────────────────────────────────────────
  function updateAxisLabels() {
    const pts = axisLabelPts.current;
    const vp = vpRef.current;
    const camera = cameraRef.current;
    const tab = currentTabRef.current;
    const sg = tab === 'symmetry' ? symmetryGuideGroupRef.current || sceneGroupRef.current : sceneGroupRef.current;
    if (!pts.X || !vp || !camera || !sg || (tab !== 'struct' && tab !== 'miller' && tab !== 'symmetry')) {
      [axLblXRef, axLblYRef, axLblZRef].forEach(r => { if (r.current) r.current.style.display = 'none'; });
      return;
    }
    const w = vp.clientWidth, h = vp.clientHeight;
    const labels = [
      { ref: axLblXRef, pt: pts.X },
      { ref: axLblYRef, pt: pts.Y },
      { ref: axLblZRef, pt: pts.Z },
    ];
    sg.updateMatrixWorld(true);
    labels.forEach(({ ref, pt }) => {
      if (!ref.current) return;
      const worldPt = pt.clone().applyMatrix4(sg.matrixWorld);
      const pos = worldPt.project(camera);
      if (pos.z >= 1.0) { ref.current.style.display = 'none'; return; }
      ref.current.style.display = 'block';
      ref.current.style.left = ((pos.x * 0.5 + 0.5) * w) + 'px';
      ref.current.style.top  = ((-pos.y * 0.5 + 0.5) * h) + 'px';
    });
  }

  // ── Scene cleanup ──────────────────────────────────────────────────────────
  function clearScene() {
    clearGroup(sceneGroupRef.current);
    clearGroup(symmetryGuideGroupRef.current);
    axisLabelPts.current = { X: null, Y: null, Z: null };
  }

  function clearGroup(sg) {
    if (!sg) return;
    while (sg.children.length > 0) {
      const child = sg.children[0];
      disposeObj(child);
      sg.remove(child);
    }
    sg.quaternion.identity();
  }

  function disposeObj(obj) {
    obj.traverse(c => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
        else c.material.dispose();
      }
    });
  }

  function tag(obj) { obj.userData.clab = true; return obj; }

  function buildSymmetryGuide(sg, operationKey, startPoint, axisOverride) {
    if (!sg) return;

    // Ensure the symmetry group is visible and ready for debug
    sg.visible = true;

    const operation = getEffectiveOperation(operationKey, axisOverride);
    if (!operation) return;

    // Determine cylinder orientation: whichever axis is currently selected
    // (display-overridden for 2//Oy / 2̄//Oy — see getDisplayCylinderAxis)
    const cylinderAxis = getDisplayCylinderAxis(operationKey, axisOverride);

    // Add a/b/c axis arrows only
    const axLen = CS * 2.0;
    const arrowHeadLen = CS * 0.25;
    const arrowHeadWidth = CS * 0.08;
    sg.add(tag(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), axLen, 0xff3333, arrowHeadLen, arrowHeadWidth)));
    sg.add(tag(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), axLen, 0x33dd33, arrowHeadLen, arrowHeadWidth)));
    sg.add(tag(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 0), axLen, 0x3399ff, arrowHeadLen, arrowHeadWidth)));

    // Axis label screen positions at arrow ends
    const axisLabelOffset = 0.12 * CS;
    axisLabelPts.current = {
      X: new THREE.Vector3(axLen + axisLabelOffset, 0, 0),
      Y: new THREE.Vector3(0, axLen + axisLabelOffset, 0),
      Z: new THREE.Vector3(0, 0, axLen + axisLabelOffset),
    };

    // Cylinder is hidden for all operations (user request). Use indicator planes instead.
    const planeMat = new THREE.MeshPhongMaterial({
      color: 0x1a3f82,
      emissive: 0x183152,
      opacity: 0.25,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const planeGeo = new THREE.CircleGeometry(CS * 1.8, 128);
    const planeA = tag(new THREE.Mesh(planeGeo, planeMat.clone()));
    const planeB = tag(new THREE.Mesh(planeGeo, planeMat.clone()));
    if (cylinderAxis === 'a') {
      planeA.rotation.y = Math.PI / 2;
      planeB.rotation.y = Math.PI / 2;
      planeA.position.x = CS * 1.5;
      planeB.position.x = -CS * 1.5;
    } else if (cylinderAxis === 'b') {
      planeA.rotation.x = Math.PI / 2;
      planeB.rotation.x = Math.PI / 2;
      planeA.position.y = CS * 1.5;
      planeB.position.y = -CS * 1.5;
    } else {
      planeA.position.z = CS * 1.5;
      planeB.position.z = -CS * 1.5;
    }
    sg.add(planeA);
    sg.add(planeB);

    // Add a visible center marker
    const centerMark = tag(new THREE.Mesh(
      new THREE.SphereGeometry(CS * 0.12, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xff3333 })
    ));
    centerMark.position.set(0,0,0);
    sg.add(centerMark);

    // End caps are omitted because the cylinder itself is hidden; planes now represent orientation.

    // Add atoms on cylinder rims based on operation — Direct mode only.
    // Step-by-Step has its own dedicated renderer (updateSymmetryScene) that
    // tracks the live point and saved checkpoints individually; drawing the
    // operation's full default-position orbit here too would add an
    // untracked gold sphere at the original point that never gets cleared
    // as the user rotates away from it (this function only reruns when the
    // operation/axis/point changes, not on every Step-by-Step rotation).
    if (!stepMode) {
      const atomRadius = 0.12 * CS;
      const cylinderRadius = CS * 1.3;
      const cylinderHalfHeight = CS * 1.5;

      // Generate points for this operation and use all resulting orbit points (top/bottom based on sign)
      const orbitPoints = generateOrbitPoints(startPoint, operation);

      // Use actual orbit point coordinates for 3D placement (correct 2//Oy/Oz etc)
      orbitPoints.forEach((point, idx) => {
        const proj = projectPointForAxis(point, cylinderAxis);
        if (!proj) return;
        const rim = mapProjectedToCylinderRim(proj, cylinderAxis, cylinderRadius, cylinderHalfHeight);
        if (!rim) return;

        const atomMat = new THREE.MeshPhongMaterial({
          color: 0xffa500, // Gold for all orbit atoms
          emissive: 0x442200,
          shininess: 80
        });

        const atom = tag(new THREE.Mesh(
          new THREE.SphereGeometry(atomRadius, 16, 12),
          atomMat
        ));
        atom.position.copy(rim);
        sg.add(atom);
      });
    }

    // Removed starting point marker - atoms on rims are sufficient
  }

  // ── Update symmetry scene with saved and preview atoms ────────────────────
  function updateSymmetryScene(operationKey, basePoint) {
    const sg = symmetryGuideGroupRef.current;
    if (!sg || currentTab !== 'symmetry') return;

    // Remove only connection guides (lines/segments), keep axis arrows in symmetry view
    sg.children.filter(child => child.type === 'Line' || child.type === 'LineSegments').forEach(child => {
      disposeObj(child);
      sg.remove(child);
    });

    const operation = getEffectiveOperation(operationKey, selectedAxis);
    if (!operation) return;

    // Remove old atom meshes (keep cylinder and arrows)
    symmetryAtomMeshesRef.current.forEach(mesh => sg.remove(mesh));
    symmetryAtomMeshesRef.current = [];

    // Determine cylinder axis: whichever axis is currently selected
    // (display-overridden for 2//Oy / 2̄//Oy — see getDisplayCylinderAxis)
    const cylinderAxis = getDisplayCylinderAxis(operationKey, selectedAxis);

    const cylinderRadius = CS * 1.3;
    const cylinderHalfHeight = CS * 1.5;
    const atomRadius = 0.12 * CS;

    // Helper to convert a 3D point to the corresponding rim position on the cylinder surface
    const mapPointToCylinder = (point) => {
      const proj = projectPointForAxis(point, cylinderAxis);
      if (!proj) return new THREE.Vector3(0, 0, 0);
      return mapProjectedToCylinderRim(proj, cylinderAxis, cylinderRadius, cylinderHalfHeight);
    };

    const pointKey = (point) => {
      if (!point) return null;
      let x, y, z;
      if (Array.isArray(point)) {
        [x, y, z] = point;
      } else if (point.x !== undefined && point.y !== undefined && point.z !== undefined) {
        x = point.x; y = point.y; z = point.z;
      } else {
        return null;
      }
      if ([x,y,z].some(v => isNaN(v))) return null;
      return `${x.toFixed(6)}_${y.toFixed(6)}_${z.toFixed(6)}`;
    };

    // Determine active base and saved points (all points on top/bottom caps for operation structures)
    const activeBasePoint = (currentBasePoint && currentBasePoint.length === 3) ? currentBasePoint : basePoint;
    const validSavedAtoms = savedAtoms.filter(atom => atom && (Array.isArray(atom) ? atom.length === 3 : true));
    const watchPoints = [
      { point: activeBasePoint, isSaved: false },
      ...validSavedAtoms.map(atom => ({ point: atom, isSaved: true })),
    ];
    const axis = cylinderAxis; // already derived from operationKey above
    const visiblePoints = watchPoints
      .map(entry => ({ ...entry, proj: projectPointForAxis(entry.point, axis) }))
      .filter(item => item.proj);

    const pointsEqual = (a, b) => {
      const [ax, ay, az] = Array.isArray(a) ? a : [a.x, a.y, a.z];
      const [bx, by, bz] = Array.isArray(b) ? b : [b.x, b.y, b.z];
      return Math.abs(ax - bx) < 1e-6 && Math.abs(ay - by) < 1e-6 && Math.abs(az - bz) < 1e-6;
    };
    // Once the live point has been saved, it sits exactly on top of that
    // saved marker until the next Rotate/Inversion moves it away — skip the
    // redundant gold sphere so only the green "saved" one is visible,
    // giving a clear confirmation that Save Position was applied.
    const activeMatchesSaved = validSavedAtoms.some(saved => pointsEqual(saved, activeBasePoint));
    // While Rotate/Inversion is animating, currentBasePoint (and therefore
    // activeBasePoint) is deliberately still the OLD position — only
    // previewAtom moves. Once it has visibly diverged from that old
    // position, stop drawing the "resting" gold sphere there too, so only
    // the single animating ball (drawn further below) is shown instead of
    // two — the old one frozen in place plus the one sweeping past it.
    // Inversion suppresses it for the whole animation (progress 0 included)
    // since the animated ball is drawn at that exact same spot at t=0 too.
    const isAnimatingAway = previewAtom && (previewAtom.isInversion || pointKey(previewAtom) !== pointKey(activeBasePoint));

    visiblePoints.forEach((entry) => {
      const { point, isSaved, proj: projection } = entry;
      if (!isSaved && (activeMatchesSaved || isAnimatingAway)) return;
      const pos = mapProjectedToCylinderRim(projection, axis, cylinderRadius, cylinderHalfHeight);
      if (!pos) return;
      // Saved positions turn green (matching the Save Position button) so
      // the user can see the click landed; the live point that
      // Rotate/Inversion will actually move stays gold.
      const matColor = isSaved ? 0x28a745 : 0xffa500;
      const matEmissive = isSaved ? 0x0a3315 : 0x442200;
      const atomMat = new THREE.MeshPhongMaterial({ color: matColor, emissive: matEmissive, shininess: 80 });
      const atom = tag(new THREE.Mesh(new THREE.SphereGeometry(atomRadius, 16, 12), atomMat));
      atom.position.copy(pos);
      sg.add(atom);
      symmetryAtomMeshesRef.current.push(atom);
    });

    // Add current preview atom (green while animating only; final position is drawn as base atom)
    if (previewAtom && previewAtom.isInversion) {
      // Map only the well-defined start point once, then slide in a
      // straight line to its exact reflection through the origin — see the
      // note in applyInversion for why re-projecting intermediate raw
      // coordinates (which pass near the origin, where direction/angle is
      // undefined) isn't used here.
      const startRim = mapPointToCylinder(previewAtom.from);
      const endRim = startRim.clone().negate();
      const pos = startRim.clone().lerp(endRim, previewAtom.progress ?? 1);
      const currentMat = new THREE.MeshPhongMaterial({ color: 0xffa500, emissive: 0x442200, shininess: 80 });
      const currentMesh = tag(new THREE.Mesh(new THREE.SphereGeometry(atomRadius, 16, 12), currentMat));
      currentMesh.position.copy(pos);
      sg.add(currentMesh);
      symmetryAtomMeshesRef.current.push(currentMesh);
    } else {
      const animatedPoint = isAnimatingAway ? previewAtom : null;
      if (animatedPoint) {
        const isAlreadySaved = savedAtoms.some(saved => {
          const [ax, ay, az] = Array.isArray(animatedPoint) ? animatedPoint : [animatedPoint.x, animatedPoint.y, animatedPoint.z];
          return Math.abs(saved.x - ax) < 1e-6 && Math.abs(saved.y - ay) < 1e-6 && Math.abs(saved.z - az) < 1e-6;
        });
        if (!isAlreadySaved) {
          const proj = projectPointForAxis(animatedPoint, axis);
          if (proj) {
            const rim = mapProjectedToCylinderRim(proj, axis, cylinderRadius, cylinderHalfHeight);
            if (rim) {
              const currentMat = new THREE.MeshPhongMaterial({ color: 0xffa500, emissive: 0x442200, shininess: 80 });
              const currentMesh = tag(new THREE.Mesh(new THREE.SphereGeometry(atomRadius, 16, 12), currentMat));
              currentMesh.position.copy(rim);
              sg.add(currentMesh);
              symmetryAtomMeshesRef.current.push(currentMesh);
            }
          }
        }
      }
    }

    // Draw all motion indicators (rotation/inversion path visualization)
    const drawMotionIndicators = true;
    if (drawMotionIndicators) {
      motionIndicators.forEach(indicator => {
      if (indicator.type === 'rotation') {
        try {
          // Determine cylinder axis for this operation
          let opCylinderAxis = 'c';
          if (indicator.axis === 'y') opCylinderAxis = 'b';
          if (indicator.axis === 'x') opCylinderAxis = 'a';

          // Curved arrow for rotation
          const angleRad = (indicator.angle * Math.PI) / 180;
          const radius = cylinderRadius * 0.8;

          // Calculate phi from the 'from' point
          const [fx, fy, fz] = indicator.from;
          let phi;
          if (opCylinderAxis === 'a') {
            phi = Math.atan2(fz, fy);
          } else if (opCylinderAxis === 'b') {
            phi = Math.atan2(fz, fx);
          } else {
            phi = Math.atan2(fy, fx);
          }

          // Determine rim height from the 'from' point
          let rimHeight;
          if (opCylinderAxis === 'a') {
            rimHeight = isNonNegativeSide(fx) ? cylinderHalfHeight : -cylinderHalfHeight;
          } else if (opCylinderAxis === 'b') {
            rimHeight = isNonNegativeSide(fy) ? cylinderHalfHeight : -cylinderHalfHeight;
          } else {
            rimHeight = isNonNegativeSide(fz) ? cylinderHalfHeight : -cylinderHalfHeight;
          }

          // Create curved path points
          const curvePoints = [];
          const numPoints = 20;
          for (let i = 0; i <= numPoints; i++) {
            const t = i / numPoints;
            const currentAngle = t * angleRad;

            let curveX, curveY, curveZ;
            if (opCylinderAxis === 'a') {
              curveX = rimHeight;
              curveY = radius * Math.cos(currentAngle + phi);
              curveZ = radius * Math.sin(currentAngle + phi);
            } else if (opCylinderAxis === 'b') {
              curveX = radius * Math.cos(currentAngle + phi);
              curveY = rimHeight;
              curveZ = radius * Math.sin(currentAngle + phi);
            } else {
              curveX = radius * Math.cos(currentAngle + phi);
              curveY = radius * Math.sin(currentAngle + phi);
              curveZ = rimHeight;
            }

            curvePoints.push(new THREE.Vector3(curveX, curveY, curveZ));
          }

          const curveGeom = new THREE.BufferGeometry().setFromPoints(curvePoints);
          const curveMat = new THREE.LineBasicMaterial({
            color: 0x378ADD,
            opacity: 0.9,
            transparent: true
          });
          const rotationCurve = new THREE.Line(curveGeom, curveMat);
          sg.add(rotationCurve);
          symmetryAtomMeshesRef.current.push(rotationCurve);

        } catch (error) {
          console.error('updateSymmetryScene: error creating rotation motion indicator', error);
        }
      } else if (indicator.type === 'inversion') {
        try {
          // Dashed lines through origin for inversion
          // Map the start point to the cylinder surface, then place the end
          // point at its exact geometric negation (rather than independently
          // re-projecting indicator.to) so the origin is always precisely the
          // midpoint of the two — guaranteed even when a coordinate is
          // exactly 0, where independently re-deriving "above/below" for the
          // inverted point could tie-break to the same side as the original
          // (since -0 >= 0 is true in JS) and produce a bent, off-center line.
          const startPoint = mapPointToCylinder(indicator.from);
          const originPoint = new THREE.Vector3(0, 0, 0);
          const endPoint = startPoint.clone().negate();

          // Draw line from base to origin
          const totalLength1 = startPoint.distanceTo(originPoint);
          const dashSize = Math.min(CS * 0.1, totalLength1 / 2);
          const gapSize = Math.min(CS * 0.05, totalLength1 / 4);
          const numDashes1 = Math.max(1, Math.floor(totalLength1 / (dashSize + gapSize)));

          for (let i = 0; i < numDashes1; i++) {
            const t1 = i / numDashes1;
            const t2 = (i + 0.5) / numDashes1;

            const dashStart = startPoint.clone().lerp(originPoint, t1);
            const dashEnd = startPoint.clone().lerp(originPoint, t2);

            const dashGeom = new THREE.BufferGeometry().setFromPoints([dashStart, dashEnd]);
            const dashMat = new THREE.LineBasicMaterial({
              color: 0x378ADD,
              opacity: 0.8,
              transparent: true
            });
            const dash = new THREE.Line(dashGeom, dashMat);
            sg.add(dash);
            symmetryAtomMeshesRef.current.push(dash);
          }

          // Draw line from origin to inverted point
          const totalLength2 = originPoint.distanceTo(endPoint);
          const dashSize2 = Math.min(CS * 0.1, totalLength2 / 2);
          const gapSize2 = Math.min(CS * 0.05, totalLength2 / 4);
          const numDashes2 = Math.max(1, Math.floor(totalLength2 / (dashSize2 + gapSize2)));

          for (let i = 0; i < numDashes2; i++) {
            const t1 = i / numDashes2;
            const t2 = (i + 0.5) / numDashes2;

            const dashStart = originPoint.clone().lerp(endPoint, t1);
            const dashEnd = originPoint.clone().lerp(endPoint, t2);

            const dashGeom = new THREE.BufferGeometry().setFromPoints([dashStart, dashEnd]);
            const dashMat = new THREE.LineBasicMaterial({
              color: 0x378ADD,
              opacity: 0.8,
              transparent: true
            });
            const dash = new THREE.Line(dashGeom, dashMat);
            sg.add(dash);
            symmetryAtomMeshesRef.current.push(dash);
          }
        } catch (error) {
          console.error('updateSymmetryScene: error creating inversion motion indicator', error);
        }
      }
    });
    }             // line 1161 - closes if (drawMotionIndicators)
    }             // line 1162


  // ── Structure building ─────────────────────────────────────────────────────
  function buildStructure(key, cSize, sMode, bMode) {
    const s = STRUCTS[key];
    const sg = sceneGroupRef.current;
    if (!sg) return;

    const { x: Nx, y: Ny, z: Nz } = cSize;
    const maxN = Math.max(Nx, Ny, Nz);
    // The camera goes back to its first position for a new structure or size, not
    // when only the bonds or the render mode change.
    const prism = hexPrism && HEX_PRISM_KEYS.includes(key);
    const viewKey = [key, Nx, Ny, Nz, prism, tabSwitchKey].join();
    if (viewKey !== lastViewRef.current) {
      lastViewRef.current = viewKey;
      setDefaultOrbit(1.05, prism ? 0.8 : 0.55, prism ? 18 : 14 + (maxN-1)*12);
    }
    applyOrbit();
    if (prism) { buildHexPrism(s, sMode, sg); return; }

    const effectiveMode = sMode;
    const atomList = s.atoms;
    const sfRadii = effectiveMode === 'cpk' ? spaceFillRadii(s) : null;

    const repsX = Array.from({length: Nx}, (_,i) => i);
    const repsY = Array.from({length: Ny}, (_,i) => i);
    const repsZ = Array.from({length: Nz}, (_,i) => i);
    const offsetX = (Nx-1) / 2, offsetY = (Ny-1) / 2, offsetZ = (Nz-1) / 2;

    repsX.forEach(ix => repsY.forEach(iy => repsZ.forEach(iz => {
      let ox, oy, oz;
      if (s.lv) {
        const [a1,a2,a3] = s.lv;
        ox = (ix-offsetX)*a1[0]+(iy-offsetY)*a2[0]+(iz-offsetZ)*a3[0];
        oy = (ix-offsetX)*a1[1]+(iy-offsetY)*a2[1]+(iz-offsetZ)*a3[1];
        oz = (ix-offsetX)*a1[2]+(iy-offsetY)*a2[2]+(iz-offsetZ)*a3[2];
      } else {
        const ax=s.ax||1, ay=s.ay||1, az=s.az||1;
        ox=(ix-offsetX)*CS*ax; oy=(iy-offsetY)*CS*ay; oz=(iz-offsetZ)*CS*az;
      }

      makeLatticeWireframe(s, ox, oy, oz, sg);

      const meshes = atomList.map((a, ai) => {
        const radius = sfRadii ? sfRadii[ai] : 0.13 * CS;
        const col = a.c || s.color || 0x4fc3f7;
        const mat = new THREE.MeshPhongMaterial({
          color: col, shininess:100, specular:0x333355,
          emissive: new THREE.Color(col).multiplyScalar(0.05)
        });
        const mesh = tag(new THREE.Mesh(new THREE.SphereGeometry(radius,32,24), mat));
        mesh.position.copy(worldPos(a.f, ox, oy, oz, s));
        sg.add(mesh);
        return mesh;
      });

      if (bMode && effectiveMode === 'bs' && CUBIC_STRUCT_KEYS.includes(key)) drawBonds(s, meshes, atomList, sg);
    })));

    // Axis arrows
    let lv1, lv2, lv3;
    if (s.lv) {
      lv1 = new THREE.Vector3(...s.lv[0]);
      lv2 = new THREE.Vector3(...s.lv[1]);
      lv3 = new THREE.Vector3(...s.lv[2]);
    } else {
      const ax2=s.ax||1, ay2=s.ay||1, az2=s.az||1;
      lv1=new THREE.Vector3(CS*ax2,0,0);
      lv2=new THREE.Vector3(0,CS*ay2,0);
      lv3=new THREE.Vector3(0,0,CS*az2);
    }

    // originCorner is the corner of one real cell of the block: the central cell
    // for an odd number of cells, the one just before the centre for an even
    // number. The arrows therefore always start from a lattice point.
    const firstCorner = N => Math.floor((N-1)/2) - (N-1)/2 - 0.5;
    const originCorner = lv1.clone().multiplyScalar(firstCorner(Nx))
      .add(lv2.clone().multiplyScalar(firstCorner(Ny)))
      .add(lv3.clone().multiplyScalar(firstCorner(Nz)));

    // The a/b/c arrows always depict the true Bravais lattice vectors of
    // ONE unit cell — fixed length regardless of the supercell repeat
    // count, since the extra repeated cells are just a display
    // duplication, not additional lattice vectors.
    [
      { vec: lv1, col: 0xff3333 },
      { vec: lv2, col: 0x33dd33 },
      { vec: lv3, col: 0x3399ff },
    ].forEach(({ vec, col }) => {
      const dir = vec.clone().normalize();
      const len = vec.length();
      sg.add(tag(new THREE.ArrowHelper(dir, originCorner, len, col,
        Math.min(len*0.18, CS*0.22), Math.min(len*0.08, CS*0.10))));
    });

    const labelPadding = 0.15 * CS;
    axisLabelPts.current = {
      X: originCorner.clone().add(lv1.clone().normalize().multiplyScalar(lv1.length() + labelPadding)),
      Y: originCorner.clone().add(lv2.clone().normalize().multiplyScalar(lv2.length() + labelPadding)),
      Z: originCorner.clone().add(lv3.clone().normalize().multiplyScalar(lv3.length() + labelPadding)),
    };

    alignGroupToY(lv3);
  }

  // Hexagonal prism (3 cells) around the c axis, with one cell drawn inside it.
  // Layer A and layer B have two colours, which shows the ABAB stacking of HCP.
  function buildHexPrism(s, sMode, sg) {
    const [a1, a2, a3] = s.lv;
    const at = ([x,y,z]) => new THREE.Vector3(...toCartesian([x, y, z-0.5], s.lv));
    const radius = sMode === 'cpk' ? spaceFillRadii(s)[0] : 0.13*CS;
    hexPrismAtoms(s).forEach(a => {
      const col = a.c || s.color;
      const mesh = tag(new THREE.Mesh(
        new THREE.SphereGeometry(radius,32,24),
        new THREE.MeshPhongMaterial({ color:col, shininess:100, specular:0x333355, emissive:new THREE.Color(col).multiplyScalar(0.05) })
      ));
      mesh.position.copy(at(a.f));
      sg.add(mesh);
    });
    const line = (pairs, opacity) => sg.add(tag(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(pairs.flat().map(at)),
      new THREE.LineBasicMaterial({ color:EDGE_COLOR, opacity, transparent:true })
    )));
    line(HEX_CORNERS.flatMap(([x,y], i) => {
      const [u,v] = HEX_CORNERS[(i+1)%6];
      return [[[x,y,0],[u,v,0]], [[x,y,1],[u,v,1]], [[x,y,0],[x,y,1]]];
    }), 0.95);
    line([[[0,0,0],[0,0,1]], [[0,0,0],[1,0,0]], [[0,0,0],[0,1,0]], [[0,0,1],[1,0,1]], [[0,0,1],[0,1,1]]], 0.45);

    const start = at([0,0,0]);
    const labels = {};
    ;[['X',a1,0xff3333],['Y',a2,0x33dd33],['Z',a3,0x3399ff]].forEach(([name,v,col]) => {
      const vec = new THREE.Vector3(...v), len = vec.length(), dir = vec.clone().normalize();
      sg.add(tag(new THREE.ArrowHelper(dir, start, len, col, Math.min(len*0.18, CS*0.22), Math.min(len*0.08, CS*0.10))));
      labels[name] = start.clone().add(dir.multiplyScalar(len+0.15*CS));
    });
    axisLabelPts.current = labels;
    alignGroupToY(new THREE.Vector3(...a3));
  }

  function drawSymmetryOrbit(orbit) {
    const sg = symmetryGuideGroupRef.current;
    if (!sg || !orbit || orbit.length === 0) return;
    const ORBIT_RADIUS = 0.12 * CS;
    // display-overridden for 2//Oy / 2̄//Oy — see getDisplayCylinderAxis
    const axis = getDisplayCylinderAxis(selectedOperation, selectedAxis);
    const noMidOrbit = filterTopBottomOrbit(orbit, axis);
    orbit = noMidOrbit;
    // Cylinder-aligned orbit coordinates derived from stereographic projection
    const radius = CS * 1.3;
    const halfHeight = CS * 1.5;

    orbit.forEach((pt, idx) => {
      const proj = projectPointForAxis(pt, axis);
      if (!proj) return;
      const worldPoint = mapProjectedToCylinderRim(proj, axis, radius, halfHeight);
      const sphere = tag(new THREE.Mesh(
        new THREE.SphereGeometry(ORBIT_RADIUS, 20, 12),
        new THREE.MeshPhongMaterial({
          color: 0xffa500,
          emissive: 0x442200,
          shininess: 60
        })
      ));
      sphere.position.copy(worldPoint);
      sg.add(sphere);
      if (idx > 0) {
        const prevProj = projectPointForAxis(orbit[idx-1], axis);
        if (prevProj) {
          const prevWorld = mapProjectedToCylinderRim(prevProj, axis, radius, halfHeight);
          const line = tag(new THREE.Line(new THREE.BufferGeometry().setFromPoints([prevWorld, worldPoint]),
            new THREE.LineBasicMaterial({ color: 0xffff66, opacity: 0.8, transparent: true })));
          sg.add(line);
        }
      }
    });
  }

  function makeLatticeWireframe(s, ox, oy, oz, sg) {
    if (s.lv) {
      const [a1,a2,a3] = s.lv;
      const pivX=0.5*(a1[0]+a2[0]+a3[0]);
      const pivY=0.5*(a1[1]+a2[1]+a3[1]);
      const pivZ=0.5*(a1[2]+a2[2]+a3[2]);
      function corner(f1,f2,f3) {
        return new THREE.Vector3(
          f1*a1[0]+f2*a2[0]+f3*a3[0]-pivX+ox,
          f1*a1[1]+f2*a2[1]+f3*a3[1]-pivY+oy,
          f1*a1[2]+f2*a2[2]+f3*a3[2]-pivZ+oz
        );
      }
      const c000=corner(0,0,0),c100=corner(1,0,0),c010=corner(0,1,0),c001=corner(0,0,1);
      const c110=corner(1,1,0),c101=corner(1,0,1),c011=corner(0,1,1),c111=corner(1,1,1);
      const edges=[[c000,c100],[c000,c010],[c000,c001],[c110,c100],[c110,c010],[c110,c111],
                   [c101,c100],[c101,c001],[c101,c111],[c011,c010],[c011,c001],[c011,c111]];
      const mat=new THREE.LineBasicMaterial({color:EDGE_COLOR,opacity:0.85,transparent:true});
      edges.forEach(([p1,p2])=>sg.add(tag(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1,p2]),mat))));
    } else {
      const ax=s.ax||1, ay=s.ay||1, az=s.az||1;
      const wf=tag(new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(CS*ax,CS*ay,CS*az)),
        new THREE.LineBasicMaterial({color:EDGE_COLOR,opacity:0.85,transparent:true})
      ));
      wf.position.set(ox,oy,oz);
      sg.add(wf);
    }
  }

  // ── Bonds ──────────────────────────────────────────────────────────────────
  function makeBondCyl(pA, pB, targetSg) {
    const sg = targetSg || sceneGroupRef.current;
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    if (len < 0.01) return;
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, len, 8, 1),
      new THREE.MeshPhongMaterial({color:0x7788cc, transparent:true, opacity:0.6, shininess:40})
    );
    if (!targetSg) tag(cyl);
    cyl.position.copy(mid);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.normalize());
    sg.add(cyl);
  }

  // Each rule below bonds only the real nearest-neighbor pairs for that
  // structure (verified against standard crystallography references — see
  // each structure's own `param`/cn fields for the same distance formulas):
  //  - ionic structures bond cation↔anion only, never same-charge pairs
  //  - sc/bcc/fcc/hcp use the exact known nearest-neighbor distance so the
  //    longer same-species diagonal (e.g. bcc/fcc corner-to-corner) is
  //    correctly excluded
  //  - diamond bonds each interior tetrahedral atom to its nearest 4
  function drawBonds(s, meshes, atoms, sg) {
    const rule = s.bondRule;
    if (rule === 'ionic') {
      // Bond only cation↔anion pairs (never same-charge), at the true
      // shortest cation-anion distance found in the cell — computed
      // dynamically rather than guessed as a fraction of the cell edge,
      // since that fraction varies by structure (a/2 for NaCl, a√3/4 for
      // ZnS/CaF₂, a√3/2 for CsCl) and a single fixed multiplier can't fit all of them.
      let minDist = Infinity;
      const candidates = [];
      for (let i=0; i<meshes.length; i++) for (let j=i+1; j<meshes.length; j++) {
        const lbI=atoms[i].lb||'', lbJ=atoms[j].lb||'';
        const isCat=lbI.includes('⁺'), isAn=lbI.includes('⁻')||lbI.includes('²⁻');
        const jCat=lbJ.includes('⁺'), jAn=lbJ.includes('⁻')||lbJ.includes('²⁻');
        if (!((isCat&&jAn)||(isAn&&jCat))) continue;
        const d = meshes[i].position.distanceTo(meshes[j].position);
        if (d>0.01) { candidates.push({i,j,d}); if (d<minDist) minDist=d; }
      }
      if (!isFinite(minDist)) return;
      const tol = minDist*0.06;
      candidates.forEach(({i,j,d}) => {
        if (Math.abs(d-minDist)<tol) makeBondCyl(meshes[i].position, meshes[j].position, sg);
      });
      return;
    }
    if (rule === 'diamond') {
      const tetIdx = atoms.reduce((acc,a,i) => { if(a.f[0]===0.25||a.f[0]===0.75) acc.push(i); return acc; }, []);
      tetIdx.forEach(ti => {
        const dists = meshes.map((m,i) => ({i,d:meshes[ti].position.distanceTo(m.position)}))
          .filter(x=>x.i!==ti&&x.d>0.01).sort((a,b)=>a.d-b.d);
        dists.slice(0,4).forEach(x => makeBondCyl(meshes[ti].position, meshes[x.i].position, sg));
      });
      return;
    }
    if (rule === 'sc') {
      // Simple Cubic: bond edge-connected corners only (distance = CS, no diagonals)
      for (let i=0; i<meshes.length; i++) for (let j=i+1; j<meshes.length; j++) {
        const d = meshes[i].position.distanceTo(meshes[j].position);
        if (Math.abs(d - CS) < 0.1) makeBondCyl(meshes[i].position, meshes[j].position, sg);
      }
      return;
    }
    if (rule === 'bcc') {
      const bodyDiag = CS*Math.sqrt(3)/2, tol = bodyDiag*0.06;
      for (let i=0; i<meshes.length; i++) for (let j=i+1; j<meshes.length; j++) {
        if (Math.abs(meshes[i].position.distanceTo(meshes[j].position)-bodyDiag)<tol)
          makeBondCyl(meshes[i].position, meshes[j].position, sg);
      }
      return;
    }
    if (rule === 'fcc') {
      const faceDiag = CS/Math.sqrt(2), tol = faceDiag*0.06;
      for (let i=0; i<meshes.length; i++) for (let j=i+1; j<meshes.length; j++) {
        if (Math.abs(meshes[i].position.distanceTo(meshes[j].position)-faceDiag)<tol)
          makeBondCyl(meshes[i].position, meshes[j].position, sg);
      }
      return;
    }
    if (rule === 'hcp') {
      // Ideal hcp: all 12 nearest neighbors of any atom sit at exactly the
      // in-plane lattice constant |a1| (unlike bcc/fcc there's no separate
      // shorter diagonal to disambiguate).
      const aLen = Math.sqrt(s.lv[0][0]**2 + s.lv[0][1]**2 + s.lv[0][2]**2);
      const tol = aLen * 0.06;
      for (let i=0; i<meshes.length; i++) for (let j=i+1; j<meshes.length; j++) {
        if (Math.abs(meshes[i].position.distanceTo(meshes[j].position)-aLen)<tol)
          makeBondCyl(meshes[i].position, meshes[j].position, sg);
      }
      return;
    }
    // Generic single-species metal placeholder (Bravais lattices without a
    // specific named structure): bond every pair within a small tolerance of
    // the shortest pairwise distance actually present in this cell.
    let minDist = Infinity;
    for (let i=0; i<meshes.length; i++) for (let j=i+1; j<meshes.length; j++) {
      const d=meshes[i].position.distanceTo(meshes[j].position);
      if (d>0.01&&d<minDist) minDist=d;
    }
    if (!isFinite(minDist)) return;
    const tol2 = minDist*1.16;
    const bondCount = new Array(meshes.length).fill(0);
    let nearest = meshes.map(() => ({ j: -1, d: Infinity }));
    for (let i=0; i<meshes.length; i++) for (let j=i+1; j<meshes.length; j++) {
      const d=meshes[i].position.distanceTo(meshes[j].position);
      if (d<=0.01) continue;
      if (d<=tol2) { makeBondCyl(meshes[i].position, meshes[j].position, sg); bondCount[i]++; bondCount[j]++; }
      if (d<nearest[i].d) nearest[i] = { j, d };
      if (d<nearest[j].d) nearest[j] = { j: i, d };
    }
    // A handful of these placeholder lattices (e.g. a body-centered cell whose
    // axes are stretched enough that the centering atom's true nearest
    // neighbor is a periodic image outside this single drawn cell) can leave
    // an atom with no bond at all within the tolerance above. Rather than
    // show a visually "orphaned" atom, connect it to its single closest
    // neighbor in the cell regardless of tolerance.
    for (let i=0; i<meshes.length; i++) {
      if (bondCount[i] === 0 && nearest[i].j !== -1) {
        makeBondCyl(meshes[i].position, meshes[nearest[i].j].position, sg);
      }
    }
  }

  // ── Struct info card ───────────────────────────────────────────────────────
  function buildStructInfo(key) {
    const s = STRUCTS[key];
    const zKey = s.bravais ? 'rowZPoints' : s.bondRule === 'ionic' ? 'rowZFormula' : 'rowZ';
    const prism = hexPrism && HEX_PRISM_KEYS.includes(key);
    const rows = [
      [t(zKey),         String(s.z)],
      [t('rowCN'),      s.cn],
      [t('rowAPF'),     s.apf],
      [t('rowParam'),   structText(s, key, 'param', lang)],
      s.rRatio ? [t('rowRatio'), structText(s, key, 'rRatio', lang)] : null,
      [t('rowSystem'),  t(s.system)],
      [t('rowExamples'),structText(s, key, 'examples', lang)],
    ].filter(Boolean);
    const notes = [
      structText(s, key, 'note', lang),
      prism ? t('noteHexPrism', { n: 3*s.z }) : null,
      s.bravais ? t('noteDrawnCell', { ratio: axisRatioText(s) }) : null,
    ].filter(Boolean);

    const seen = new Map();
    s.atoms.forEach(a => {
      const lb = a.lb || s.label;
      if (!seen.has(lb)) seen.set(lb, a.c || s.color || 0x4fc3f7);
    });

    return { rows, notes, legend: [...seen.entries()] };
  }

  // ── updateStruct (reactive) ────────────────────────────────────────────────
  useEffect(() => {
    if (currentTab !== 'struct') return;
    if (sceneGroupRef.current) sceneGroupRef.current.visible = true;
    if (symmetryGuideGroupRef.current) symmetryGuideGroupRef.current.visible = false;
    clearGroup(sceneGroupRef.current);
    orbitTargetRef.current.set(0,0,0);
    buildStructure(structKey, cellSize, renderMode, showBonds);
    applyOrbit();
    // Force camera projection update
    const cam = cameraRef.current;
    if (cam) {
      cam.updateProjectionMatrix();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab, tabSwitchKey, structKey, cellSize, showBonds, renderMode, hexPrism]);

  // ── Miller scene ───────────────────────────────────────────────────────────
  // Everything is computed in cell coordinates measured from the chosen origin,
  // then converted with the vectors of the chosen lattice (lib/miller.js).
  const millerBox = {
    min: millerOrigin.map(o => (o === 0 ? 0 : -o)),
    max: [cellSize.x-millerOrigin[0], cellSize.y-millerOrigin[1], cellSize.z-millerOrigin[2]],
  };
  const millerDir = [millerU, millerV, millerW], millerPlane = [millerH, millerK, millerL];
  const isZero = idx => idx.every(n => n === 0);

  function buildMillerScene(plane) {
    const sg = sceneGroupRef.current;
    const L = Miller.latticeOf(millerLattice);
    const at = p => new THREE.Vector3(...toCartesian(p, L));
    const { min, max } = millerBox;

    const addNode = (pos, radius, color, glow) => {
      const m = tag(new THREE.Mesh(
        new THREE.SphereGeometry(radius,16,12),
        new THREE.MeshPhongMaterial({ color, emissive:new THREE.Color(color).multiplyScalar(glow), shininess:100 })
      ));
      m.position.copy(pos);
      sg.add(m);
    };
    // Lattice points in the plane are orange. The origin marker is always drawn,
    // also when a fractional origin is not a lattice point.
    Miller.latticeNodes(millerLattice, [cellSize.x, cellSize.y, cellSize.z]).forEach(p => {
      const q = p.map((x,i) => x-millerOrigin[i]);
      if (q.every(x => Math.abs(x) < 1e-6)) return;
      const inPlane = plane && Math.abs(q[0]*millerH + q[1]*millerK + q[2]*millerL - plane.n) < 1e-6;
      addNode(at(q), inPlane ? 0.2 : 0.14, inPlane ? 0xffa726 : 0x4fc3f7, inPlane ? 0.3 : 0.08);
    });
    addNode(new THREE.Vector3(), 0.26, 0x00d4ff, 0.5);

    const edges = [];
    for (let axis=0; axis<3; axis++) {
      const [u,v] = [0,1,2].filter(i => i !== axis);
      for (let i=min[u]; i<=max[u]+1e-6; i++) for (let j=min[v]; j<=max[v]+1e-6; j++) {
        const p = [0,0,0]; p[u] = i; p[v] = j;
        const q = [...p]; p[axis] = min[axis]; q[axis] = max[axis];
        edges.push(at(p), at(q));
      }
    }
    sg.add(tag(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(edges),
      new THREE.LineBasicMaterial({ color:EDGE_COLOR, opacity:0.75, transparent:true })
    )));

    // a, b, c arrows: always one cell long (plus the tip), whatever the number of cells.
    const corner = at(min);
    const labels = {};
    ;[['X',0xff3333],['Y',0x33dd33],['Z',0x3399ff]].forEach(([name,col], i) => {
      const vec = new THREE.Vector3(...L[i]), dir = vec.clone().normalize(), len = vec.length()+0.3*CS;
      sg.add(tag(new THREE.ArrowHelper(dir, corner, len, col, 0.3, 0.12)));
      labels[name] = corner.clone().add(dir.clone().multiplyScalar(len+0.18*CS));
    });
    axisLabelPts.current = labels;
  }

  function drawDirection() {
    if (isZero(millerDir)) return;
    const end = new THREE.Vector3(...toCartesian(millerDir, Miller.latticeOf(millerLattice)));
    const len = end.length();
    sceneGroupRef.current.add(tag(new THREE.ArrowHelper(end.normalize(), new THREE.Vector3(), len, 0xffdd00, 0.45, 0.2)));
  }

  function drawPlanes(planes) {
    const sg = sceneGroupRef.current;
    const L = Miller.latticeOf(millerLattice);
    const COLORS = [0x3d6bff,0x33aa33,0xff4433,0xcc44ff,0x00b8b8,0xff9900];
    planes.forEach(({ n, points }) => {
      const col = millerFamily ? COLORS[((n%6)+6)%6] : COLORS[0];
      const corners = points.map(p => new THREE.Vector3(...toCartesian(p, L)));
      const geo = new THREE.BufferGeometry().setFromPoints(corners);
      geo.setIndex(corners.slice(2).flatMap((_, i) => [0, i+1, i+2]));
      sg.add(tag(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color:col, transparent:true, opacity:millerFamily ? 0.35 : 0.5, side:THREE.DoubleSide, depthWrite:false,
      }))));
      sg.add(tag(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(corners), new THREE.LineBasicMaterial({ color:col }))));

      // Where this plane cuts the axes that start at the origin: n/h, n/k, n/l.
      if (millerFamily || n === 0) return;
      millerPlane.forEach((h, i) => {
        if (h === 0) return;
        const cutPoint = [0,0,0]; cutPoint[i] = n/h;
        const oct = tag(new THREE.Mesh(new THREE.OctahedronGeometry(0.24,0), new THREE.MeshPhongMaterial({ color:0xffffff, emissive:0x888800, shininess:120 })));
        oct.position.set(...toCartesian(cutPoint, L));
        sg.add(oct);
      });
    });
    const normal = new THREE.Vector3(...Miller.planeNormal(millerPlane, L)).normalize();
    sg.add(tag(new THREE.ArrowHelper(normal, new THREE.Vector3(), CS*0.95, 0xffdd00, 0.4, 0.17)));
  }

  // Text under the index fields: what is drawn and why. `idx` in a note replaces
  // the {idx} token, so that negative indices get a real overbar.
  function buildMillerInfo() {
    const isPlane = millerSub === 'plane';
    const idx = isPlane ? millerPlane : millerDir;
    if (isZero(idx)) return { notes: [{ text: t('mnNoIndices') }] };

    const L = Miller.latticeOf(millerLattice);
    const cubic = Miller.isCubicLattice(millerLattice);
    const AXES = ['a','b','c'];
    const latticeName = { sc: lang === 'fr' ? 'CS' : 'SC', bcc: lang === 'fr' ? 'CC' : 'BCC', fcc: lang === 'fr' ? 'CFC' : 'FCC' }[millerLattice];
    const factor = Miller.commonFactor(idx), reduced = idx.map(n => n/factor + 0);
    const type = reduced.map(Math.abs).sort().join('');
    const squared = cubic ? idx.reduce((sum,n) => sum+n*n, 0) : NaN;
    const rows = [], notes = [];

    if (cubic) rows.push([t('rowFamily'), { open: isPlane ? '{' : '⟨', close: isPlane ? '}' : '⟩', idx: idx.map(Math.abs), after: ` · ${t(isPlane ? 'familyPlanes' : 'familyDirections', { n: Miller.cubicFamilySize(idx) })}` }]);

    if (isPlane) {
      const cuts = idx.map((h,i) => (h === 0 ? '∞' : `${h < 0 ? '−' : ''}${AXES[i]}${Math.abs(h) === 1 ? '' : `/${Math.abs(h)}`}`));
      const shown = Miller.firstPlane(idx, millerBox.min, millerBox.max);
      rows.push([t('rowIntercepts'), cuts.join(', ')]);
      rows.push([t('rowSpacing'), lengthText(squared, Miller.planeSpacing(idx, L), true)]);
      if (millerLattice === 'hex_p') rows.push([t('rowFourIndices'), { open:'(', close:')', idx:[idx[0], idx[1], -(idx[0]+idx[1])+0, idx[2]] }]);

      const zeros = AXES.filter((_,i) => idx[i] === 0);
      if (zeros.length === 1) notes.push({ text: t('mnZeroOne', { x: zeros[0] }) });
      if (zeros.length === 2) notes.push({ text: t('mnZeroTwo', { x: zeros[0], y: zeros[1] }) });
      if (factor === 1 && type === { sc:'001', bcc:'011', fcc:'111' }[millerLattice]) notes.push({ text: t('mnDensePlane', { l: latticeName }) });
      if (Miller.hasHalfwayPlanes(millerLattice, idx)) notes.push({ text: t('mnHalfway') });
      if (factor > 1) notes.push({ text: t('mnFactorPlane', { n: factor }), idx: reduced });
      if (!millerFamily && shown && shown.n !== 1) notes.push({ text: t('mnOrigin'), idx: Miller.originForNegative(idx) });
      notes.push({ text: t(cubic ? 'mnNormalCubic' : 'mnNormalOther'), idx });
    } else {
      rows.push([t('rowLength'), lengthText(squared, Miller.directionLength(idx, L), false)]);
      if (type === { sc:'001', bcc:'111', fcc:'011' }[millerLattice]) notes.push({ text: t('mnTouching', { l: latticeName }) });
      if (factor > 1) notes.push({ text: t('mnFactorDir'), idx: reduced });
    }
    if (idx.some(n => n < 0)) notes.push({ text: t('mnNegative') });
    if (!cubic) notes.push({ text: t('mnDrawnCell', { ratio: axisRatioText(STRUCTS[millerLattice]) }) });
    return { title: { open: isPlane ? '(' : '[', close: isPlane ? ')' : ']', idx }, rows, notes };
  }

  // ── updateMiller (reactive) ────────────────────────────────────────────────
  useEffect(() => {
    if (currentTab !== 'miller') return;
    const sg = sceneGroupRef.current;
    if (sg) sg.visible = true;
    if (symmetryGuideGroupRef.current) symmetryGuideGroupRef.current.visible = false;
    clearGroup(sg);

    const showPlanes = millerSub === 'plane' && !isZero(millerPlane);
    const first = showPlanes && !millerFamily ? Miller.firstPlane(millerPlane, millerBox.min, millerBox.max) : null;
    buildMillerScene(first);
    if (millerSub === 'dir') drawDirection();
    else if (showPlanes) drawPlanes(millerFamily ? Miller.planesInBox(millerPlane, millerBox.min, millerBox.max) : [first].filter(Boolean));

    // Same orientation as in the Structures tab: c points up.
    const L = Miller.latticeOf(millerLattice);
    alignGroupToY(new THREE.Vector3(...L[2]));
    const centre = millerBox.min.map((x,i) => (x+millerBox.max[i])/2);
    orbitTargetRef.current.set(...toCartesian(centre, L)).applyQuaternion(sg.quaternion);
    const viewKey = ['miller', millerLattice, cellSize.x, cellSize.y, cellSize.z, tabSwitchKey].join();
    if (viewKey !== lastViewRef.current) {
      lastViewRef.current = viewKey;
      resetCam();
      return;
    }
    applyOrbit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab, tabSwitchKey, millerSub, cellSize, millerOrigin, millerLattice, millerFamily, millerU, millerV, millerW, millerH, millerK, millerL]);

  useEffect(() => {
    if (currentTab !== 'symmetry') return;
    clearGroup(symmetryGuideGroupRef.current);
    orbitTargetRef.current.set(0,0,0);
    if (sceneGroupRef.current) sceneGroupRef.current.visible = false;
    if (symmetryGuideGroupRef.current) symmetryGuideGroupRef.current.visible = true;
    // Symmetry guide group (cylinder + markers)
    buildSymmetryGuide(symmetryGuideGroupRef.current, selectedOperation, symmetryPoint, selectedAxis);
    // Show atoms for the currently selected operation. Only in Direct mode:
    // Step-by-Step has its own dedicated renderer (updateSymmetryScene,
    // below) that tracks the live point and saved positions individually,
    // and drawing this too would add a redundant same-position gold sphere
    // that z-fights with the saved (green) marker.
    if (!stepMode) {
      const operation = getEffectiveOperation(selectedOperation, selectedAxis);
      const base = currentBasePoint || symmetryPoint;
      if (operation) {
        const orbitPoints = generateOrbitPoints(base, operation);
        drawSymmetryOrbit(orbitPoints);
      }
    }
    // Always show a fixed orthogonal frame — x down, y right, z up on
    // screen — the same x/y/z convention already used in the 2D
    // Stereographic Projection legend, independent of the selected
    // operation's axis or the real structure's true lattice shape.
    alignGroupToY(new THREE.Vector3(0, 0, 1), symmetryGuideGroupRef.current);
    symmetryGuideGroupRef.current.rotateZ(-52 * Math.PI / 180);
    applyOrbit();
    // Place the orbit/atom markers BEFORE centering: centering on the guide
    // (axes + caps only, before atoms are added) leaves the camera aimed at a
    // point that doesn't match the final scene once atoms are placed, which is
    // most visible after editing the Starting Point (that state change doesn't
    // trigger any other effect that re-centers afterward).
    updateSymmetryScene(selectedOperation, currentBasePoint);
    centerOrbitOnScene(symmetryGuideGroupRef.current);
    // Force camera projection update
    const cam = cameraRef.current;
    if (cam) {
      cam.updateProjectionMatrix();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab, tabSwitchKey, selectedOperation, selectedAxis, symmetryPoint, stepMode]);

  // ── Update 3D scene with saved/preview atoms for Application Mode ─────────
  useEffect(() => {
    if (currentTab !== 'symmetry') return;
    updateSymmetryScene(selectedOperation, symmetryPoint);
    // Prefer the current selected base point for the active atom display if set
    // to keep the previous atom visible when applying rotation/inversion.
    // The helper uses currentBasePoint inside updateSymmetryScene.
    centerOrbitOnScene(symmetryGuideGroupRef.current);
    updateAxisLabels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab, tabSwitchKey, savedAtoms, previewAtom, selectedOperation, currentBasePoint]);

  // ── Tab switching ──────────────────────────────────────────────────────────
  function handleSwitchTab(tab) {
    // Ensure the gallery rendering loop is stopped when leaving gallery
    if (currentTab === 'gallery' && tab !== 'gallery') disposeGallery();
    if (tab === 'gallery') disposeGallery();
    // Keep group clearing scoped to the target tab effect for graceful transition
    if (tab === 'struct' || tab === 'miller') {
      clearGroup(sceneGroupRef.current);
    } else if (tab === 'symmetry') {
      clearGroup(symmetryGuideGroupRef.current);
    } else {
      clearScene();
    }
    setMobileDrawerOpen(false);
    
    // Clear symmetry state when leaving symmetry tab
    if (currentTab === 'symmetry' && tab !== 'symmetry') {
      symmetryAnimTokenRef.current++; // cancel any in-flight rotation/inversion animation
      setSavedAtoms([]);
      setPreviewAtom(null);
      setOperationsLog([]);
      setSelectedOperation('1');
      setSymmetryPoint([...DEFAULT_SYMMETRY_POINT]);
      setCurrentBasePoint([...DEFAULT_SYMMETRY_POINT]);
    }
    
    // The other tabs keep their settings (structure, cells, indices): only the
    // symmetry construction starts again. The 3D groups are shown or hidden here
    // and the effect of the new tab builds its scene.
    if (tab === 'symmetry') {
      handleSymmetryReset();
      setSelectedOperation('1');
      setSelectedAxis('c');
      setAxisAutoSynced(true);
      setStepMode(false);
      setStepFreshEntry(false);
    }
    if (sceneGroupRef.current) sceneGroupRef.current.visible = tab === 'struct' || tab === 'miller';
    if (symmetryGuideGroupRef.current) symmetryGuideGroupRef.current.visible = tab === 'symmetry';

    // Change tab and increment switch key to force effect re-run
    setCurrentTab(tab);
    setTabSwitchKey(k => k + 1);
  }

  // Presets always set all three axes to the same N; a custom axis edit
  // only touches that one axis, leaving the other two as they were, capped
  // at MAX_CELL_REPS per axis to keep mesh counts from freezing the tab.
  function setCellPreset(n) {
    setCellSizeMode('preset');
    setCellSizeState({ x: n, y: n, z: n });
  }
  function setCellAxis(axis, value) {
    const n = Math.max(1, Math.min(MAX_CELL_REPS, Math.round(Number(value)) || 1));
    setCellSizeState(prev => ({ ...prev, [axis]: n }));
  }

  // Custom origin corner accepts any real (fractional) value per axis, so
  // a direction/plane can be verified starting from a non-lattice point
  // such as a face- or body-centred atom (e.g. 0.5, 0.5, 0).
  function setMillerOriginAxis(idx, value) {
    const n = Number(value);
    setMillerOrigin(prev => {
      const next = [...prev];
      next[idx] = Number.isFinite(n) ? n : 0;
      return next;
    });
  }

  // Back to the first point. In Step-by-Step the mode stays open.
  function handleSymmetryReset() {
    symmetryAnimTokenRef.current++; // cancel any in-flight rotation/inversion animation
    setSymmetryPoint([...DEFAULT_SYMMETRY_POINT]);
    setCurrentBasePoint([...DEFAULT_SYMMETRY_POINT]);
    setSavedAtoms([]);
    setPreviewAtom(null);
    setOperationsLog([]);
    setMotionIndicators([]);
  }

  function handleSymmetryUndo() {
    if (operationsLog.length === 0) return;

    // Cancel any in-flight rotation/inversion animation so it can't finish
    // afterward and clobber the restored state with its own endpoint.
    symmetryAnimTokenRef.current++;

    const lastEntry = operationsLog[operationsLog.length - 1];
    setOperationsLog(prev => prev.slice(0, -1));
    setPreviewAtom(null);

    if (lastEntry.type === 'save') {
      // Save Position doesn't move the point: undoing it only removes the
      // saved (green) atom, currentBasePoint and motionIndicators stay.
      setSavedAtoms(prev => prev.slice(0, -1));
    } else {
      // Rotation/inversion: the last motion indicator's `from` is the exact
      // pre-operation point — restore currentBasePoint to it and drop the
      // arc so the 3D view stays in sync with the reversed state.
      const lastIndicator = motionIndicators[motionIndicators.length - 1];
      setMotionIndicators(prev => prev.slice(0, -1));
      if (lastIndicator) {
        setCurrentBasePoint([...lastIndicator.from]);
      }
    }
  }

  function handleOperationSelect(operation) {
    // The `stepFreshEntry`/`stepMode` exceptions let an explicit click on
    // the already-selected operation still count as a real pick — either to
    // clear the suppressed "1" highlight, or (while in Step-by-Step) to
    // drop back to the default view even though the operation itself
    // didn't change.
    if (operation === selectedOperation && !stepFreshEntry && !stepMode) return;

    // Reset all application mode state when operation changes
    symmetryAnimTokenRef.current++; // cancel any in-flight rotation/inversion animation
    setSelectedOperation(operation);
    setSelectedAxis(SYMMETRY_OPERATIONS[operation]?.axis || 'c');
    setAxisAutoSynced(true); // axis changed as a side effect — don't highlight it in the axis picker
    setCurrentBasePoint(symmetryPoint);
    setSavedAtoms([]);
    setPreviewAtom(null);
    setOperationsLog([]);
    setMotionIndicators([]); // clear any leftover rotation/inversion arc from a previous operation
    setStepFreshEntry(false);
    setStepMode(false); // picking a Select Operation button always drops back to the default (non step-by-step) view

    // Update the 3D scene with the new operation
    updateSymmetryScene(operation, symmetryPoint);
  }

  // Dedicated handler for the Step-by-Step toggle button. This deliberately
  // does NOT go through handleOperationSelect: that function's "no-op if
  // operation unchanged" guard reads `stepMode`/`stepFreshEntry` from this
  // render's closure, which is still the pre-toggle value at the moment
  // it'd be called from here (setStepMode's effect isn't visible yet in the
  // same synchronous handler) — so routing through it silently skipped the
  // scene reset whenever selectedOperation was already '1'. A standalone,
  // unconditional reset avoids that class of bug entirely.
  function handleStepModeToggle() {
    const next = !stepMode;
    symmetryAnimTokenRef.current++; // cancel any in-flight rotation/inversion animation
    setStepMode(next);
    setSelectedOperation('1');
    setSelectedAxis('c');
    setAxisAutoSynced(true);
    setCurrentBasePoint(symmetryPoint);
    setSavedAtoms([]);
    setPreviewAtom(null);
    setOperationsLog([]);
    setMotionIndicators([]);
    setStepFreshEntry(next); // suppress the "1" highlight only when entering, not when leaving
    updateSymmetryScene('1', symmetryPoint);
  }

  function handleAxisSelect(axis) {
    // Deliberately does NOT touch stepFreshEntry: the Rotation Axis picker
    // lives in the Step-by-Step subsection, not Select Operation, so using
    // it must never make a Select Operation button look clicked.
    // The `axisAutoSynced` exception mirrors stepFreshEntry: an explicit
    // click on the already-synced axis still counts as a real pick.
    if (axis === selectedAxis && !axisAutoSynced) return;
    symmetryAnimTokenRef.current++; // cancel any in-flight rotation/inversion animation
    setSelectedAxis(axis);
    setAxisAutoSynced(false); // now explicitly chosen by the user — safe to highlight
    setCurrentBasePoint(symmetryPoint);
    setSavedAtoms([]);
    setPreviewAtom(null);
    setOperationsLog([]);
    setMotionIndicators([]); // clear any leftover rotation/inversion arc from the previous axis
  }

  function applyRotation(angleDeg) {
    try {
      // Validate angle input
      if (typeof angleDeg !== 'number' || isNaN(angleDeg)) {
        console.error('applyRotation: invalid angle', angleDeg);
        return;
      }

      // Validate input
      if (!currentBasePoint || currentBasePoint.length < 3) {
        console.error('applyRotation: invalid currentBasePoint', currentBasePoint);
        return;
      }

      const [x, y, z] = currentBasePoint;
      if (isNaN(x) || isNaN(y) || isNaN(z)) {
        console.error('applyRotation: NaN in currentBasePoint', { x, y, z });
        return;
      }

      const angle = (angleDeg * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      // Rotation axis comes directly from the axis picker (single source of truth)
      const axis = selectedAxis === 'b' ? 'y' : selectedAxis === 'a' ? 'x' : 'z';

      let newX, newY, newZ;
      if (axis === 'x') {
        // Rotation around x-axis
        newX = x;
        newY = y * cos - z * sin;
        newZ = y * sin + z * cos;
      } else if (axis === 'y') {
        // Rotation around y-axis
        newX = x * cos + z * sin;
        newY = y;
        newZ = -x * sin + z * cos;
      } else {
        // Rotation around z-axis (default)
        newX = x * cos - y * sin;
        newY = x * sin + y * cos;
        newZ = z;
      }

      // Validate computed coordinates
      if (isNaN(newX) || isNaN(newY) || isNaN(newZ)) {
        console.error('applyRotation: computed NaN coordinates', { newX, newY, newZ });
        return;
      }

      // Store the previous position for motion indicator
      const previousPoint = [...currentBasePoint];
      const newPoint = [newX, newY, newZ];

      // Animation duration based on speed
      const getAnimationDuration = (speed) => {
        switch (speed) {
          case 'slow': return 2000; // 2 seconds
          case 'fast': return 200;  // 0.2 seconds
          default: return 800;      // 0.8 seconds for normal
        }
      };

      const duration = getAnimationDuration(animationSpeed);
      const startTime = Date.now();

      // Invalidate any previously in-flight rotation/inversion animation so
      // rapid-fire clicks can't race each other or leak into a tab switch /
      // reset that already moved state elsewhere.
      const myAnimToken = ++symmetryAnimTokenRef.current;

      // Add motion indicator immediately so the curved arc is visible during animation
      const motionIndicator = {
        type: 'rotation',
        from: previousPoint,
        to: newPoint,
        angle: angleDeg,
        axis: axis,
        operation: `Rotation ${angleDeg}° // O${axis.toUpperCase()}`
      };
      setMotionIndicators(prev => [...prev, motionIndicator]);

      // Keep currentBasePoint fixed during animation; previewAtom moves
      setPreviewAtom(previousPoint);

      // Animation function
      const animate = () => {
        if (symmetryAnimTokenRef.current !== myAnimToken) return; // superseded/cancelled

        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Sweep the actual angle rather than lerping x/y/z in a straight
        // line: a straight-line chord between start and end cuts through
        // the rotation axis itself at 180° (collapsing to the center
        // mid-animation) and is subtly off-arc at every other angle too.
        const t = angle * progress;
        const tc = Math.cos(t), ts = Math.sin(t);
        let currentX, currentY, currentZ;
        if (axis === 'x') {
          currentX = x;
          currentY = y * tc - z * ts;
          currentZ = y * ts + z * tc;
        } else if (axis === 'y') {
          currentX = x * tc + z * ts;
          currentY = y;
          currentZ = -x * ts + z * tc;
        } else {
          currentX = x * tc - y * ts;
          currentY = x * ts + y * tc;
          currentZ = z;
        }
        setPreviewAtom({ x: currentX, y: currentY, z: currentZ, isPreview: true });

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          // Deliberately does NOT touch symmetryPoint: that must stay the
          // fixed starting point for this operation (savedAtoms tracks the
          // checkpoint history) so "Back" can correctly fall back to it
          // once every saved position has been popped, instead of landing
          // back on wherever the last rotation happened to end.
          setCurrentBasePoint(newPoint);
          setPreviewAtom(null);
          // Animation complete - add to operations log
          setOperationsLog(prev => [...prev, {
            type: 'transform',
            step: savedAtoms.length + motionIndicators.length + 1,
            from: `(${previousPoint[0].toFixed(2)}, ${previousPoint[1].toFixed(2)}, ${previousPoint[2].toFixed(2)})`,
            to: `(${newPoint[0].toFixed(2)}, ${newPoint[1].toFixed(2)}, ${newPoint[2].toFixed(2)})`,
            isAbovePlane: isNonNegativeSide(axis === 'x' ? newX : axis === 'y' ? newY : newZ)
          }]);
        }
      };

      // Start animation
      animate();

    } catch (error) {
      console.error('applyRotation: unexpected error', error);
    }
  }

  function applyInversion() {
    try {
      // Validate input
      if (!currentBasePoint || currentBasePoint.length < 3) {
        console.error('applyInversion: invalid currentBasePoint', currentBasePoint);
        return;
      }

      const [x, y, z] = currentBasePoint;
      if (isNaN(x) || isNaN(y) || isNaN(z)) {
        console.error('applyInversion: NaN in currentBasePoint', { x, y, z });
        return;
      }

      // Store the previous position for motion indicator
      const previousPoint = [...currentBasePoint];
      const newPoint = [-x, -y, -z];

      // Animation duration based on speed
      const getAnimationDuration = (speed) => {
        switch (speed) {
          case 'slow': return 2000; // 2 seconds
          case 'fast': return 200;  // 0.2 seconds
          default: return 800;      // 0.8 seconds for normal
        }
      };

      const duration = getAnimationDuration(animationSpeed);
      const startTime = Date.now();

      // Invalidate any previously in-flight rotation/inversion animation so
      // rapid-fire clicks can't race each other or leak into a tab switch /
      // reset that already moved state elsewhere.
      const myAnimToken = ++symmetryAnimTokenRef.current;

      // Add motion indicator immediately so the dashed line is visible during animation
      const motionIndicator = {
        type: 'inversion',
        from: previousPoint,
        to: newPoint,
        operation: 'Inversion'
      };
      setMotionIndicators(prev => [...prev, motionIndicator]);

      // Keep currentBasePoint fixed during animation; previewAtom animates.
      // Unlike rotation, inversion is NOT rendered by re-projecting the
      // interpolated raw (x,y,z) each frame: near the origin that vector's
      // angle/side becomes numerically unstable (a near-zero vector has no
      // well-defined direction), which made the animated ball wander off
      // the straight inversion line instead of sliding smoothly through the
      // center. Instead the renderers map only the well-defined start point
      // once and interpolate the RENDER-SPACE position between it and its
      // exact reflection — see `isInversion`/`progress`/`from` below.
      setPreviewAtom({ x: previousPoint[0], y: previousPoint[1], z: previousPoint[2], isPreview: true, isInversion: true, progress: 0, from: previousPoint });

      // Animation function
      const animate = () => {
        if (symmetryAnimTokenRef.current !== myAnimToken) return; // superseded/cancelled

        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        setPreviewAtom({ x: previousPoint[0], y: previousPoint[1], z: previousPoint[2], isPreview: true, isInversion: true, progress, from: previousPoint });

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          // Ensure end position is exact in case of floating point rounding.
          // Deliberately does NOT touch symmetryPoint — see the matching
          // note in applyRotation's completion branch.
          setCurrentBasePoint(newPoint);
          setPreviewAtom(null);

          // Animation complete - add to operations log
          setOperationsLog(prev => [...prev, {
            type: 'transform',
            step: savedAtoms.length + motionIndicators.length + 1,
            operation: 'Inversion',
            from: `(${previousPoint[0].toFixed(2)}, ${previousPoint[1].toFixed(2)}, ${previousPoint[2].toFixed(2)})`,
            to: `(${newPoint[0].toFixed(2)}, ${newPoint[1].toFixed(2)}, ${newPoint[2].toFixed(2)})`,
            isAbovePlane: isNonNegativeSide(selectedAxis === 'b' ? newPoint[1] : selectedAxis === 'a' ? newPoint[0] : newPoint[2])
          }]);
        }
      };

      // Start animation
      animate();

    } catch (error) {
      console.error('applyInversion: unexpected error', error);
    }
  }

  function savePosition() {
    // Add current position to saved atoms
    const currentPos = currentBasePoint;
    if (!currentPos || currentPos.length < 3) return;

    // Validate coordinates
    if (isNaN(currentPos[0]) || isNaN(currentPos[1]) || isNaN(currentPos[2])) {
      console.error('savePosition: invalid currentBasePoint coordinates', currentPos);
      return;
    }

    const axis = selectedAxis || 'c';
    const heightIndex = axis === 'b' ? 1 : axis === 'a' ? 0 : 2;
    const isAbove = isNonNegativeSide(currentPos[heightIndex]);

    const newAtom = {
      x: currentPos[0],
      y: currentPos[1],
      z: currentPos[2],
      isAbovePlane: isAbove,
      stepIndex: savedAtoms.length + 1
    };
    setSavedAtoms(prev => [...prev, newAtom]);
    // Track this as an undoable step too — Undo needs to know a Save
    // Position click happened so it can pop the saved (green) atom(s) back
    // off instead of leaving them stranded when the preceding rotation/
    // inversion gets undone.
    setOperationsLog(prev => [...prev, { type: 'save' }]);
  }

  function filterTopBottomOrbit(points, axis) {
    if (!Array.isArray(points) || points.length === 0) return [];
    const index = axis === 'a' ? 0 : axis === 'b' ? 1 : 2;
    // Keep every point, just partitioned into top/bottom — this used to
    // stop at the *first* top and *first* bottom point found, which only
    // ever looked correct for operations with exactly one pair (a plain
    // mirror, a 2-fold rotation). For a compound operation like 6̄, whose
    // orbit contains 3 distinct top/bottom pairs at different azimuths,
    // that early-exit silently discarded 4 of the 6 points. Any true
    // exact-duplicate removal already happened upstream in
    // generateOrbitPoints, so there's no dedup work left to do here.
    const top = [];
    const bottom = [];
    for (const point of points) {
      if (!point || point.length < 3) continue;
      if (isNonNegativeSide(point[index])) top.push(point);
      else bottom.push(point);
    }
    return [...top, ...bottom];
  }

  function projectPointForAxis(point, axis) {
    const [x, y, z] = Array.isArray(point) ? point : [point?.x, point?.y, point?.z];
    if ([x, y, z].some(v => typeof v !== 'number' || isNaN(v))) return null;

    let planeX, planeY, height;
    if (axis === 'a') {
      planeX = y;
      planeY = z;
      height = x;
    } else if (axis === 'b') {
      planeX = x;
      planeY = z;
      height = y;
    } else {
      planeX = x;
      planeY = y;
      height = z;
    }

    const rPlane = Math.sqrt(planeX * planeX + planeY * planeY);
    const phi = rPlane === 0 ? 0 : Math.atan2(planeY, planeX);
    return {
      planeX,
      planeY,
      height,
      isAbove: isNonNegativeSide(height),
      phi,
      rPlane,
    };
  }

  function mapProjectedToCylinderRim(proj, axis, cylinderRadius, cylinderHalfHeight) {
    if (!proj) return null;
    const rimHeight = proj.isAbove ? cylinderHalfHeight : -cylinderHalfHeight;
    const cosPhi = Math.cos(proj.phi);
    const sinPhi = Math.sin(proj.phi);

    if (axis === 'a') {
      return new THREE.Vector3(rimHeight, cylinderRadius * cosPhi, cylinderRadius * sinPhi);
    }
    if (axis === 'b') {
      return new THREE.Vector3(cylinderRadius * cosPhi, rimHeight, cylinderRadius * sinPhi);
    }
    return new THREE.Vector3(cylinderRadius * cosPhi, cylinderRadius * sinPhi, rimHeight);
  }

  // ── Gallery ────────────────────────────────────────────────────────────────
  function disposeGallery() {
    galleryActive.current = false;
    if (galleryRAF.current) { cancelAnimationFrame(galleryRAF.current); galleryRAF.current = null; }
    galleryItems.current.forEach(g => {
      g.scene.traverse(c => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
          else c.material.dispose();
        }
      });
    });
    galleryItems.current = [];
    if (vpGalleryRef.current) vpGalleryRef.current.innerHTML = '';
  }

  useEffect(() => {
    if (currentTab !== 'gallery') return;
    const container = vpGalleryRef.current;
    const gRenderer = gRendererRef.current;
    if (!container || !gRenderer) return;

    disposeGallery();
    container.innerHTML = '';
    galleryActive.current = true;
    const keys = Object.keys(STRUCTS);
    const visibleSet = new Set();
    const canvasW = 220; const canvasH = 160;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(e => {
        const idx = parseInt(e.target.dataset.galleryIdx);
        if (e.isIntersecting) visibleSet.add(idx); else visibleSet.delete(idx);
      });
    }, { root: container, threshold: 0.1 });

    keys.forEach((key, ki) => {
      const s = STRUCTS[key];
      const displayName = t(STRUCT_NAME_KEY[key]) || s.name;
      const card = document.createElement('div');
      card.className = 'gallery-card';
      card.setAttribute('data-key', key);
      card.setAttribute('data-gallery-idx', ki);
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', t('ariaViewInDetail', { name: displayName }));
      card.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setStructKey(key);
        handleSwitchTab('struct');
      });
      card.onkeydown = (e) => { if (e.key==='Enter'||e.key===' ') card.click(); };

      const wrap = document.createElement('div');
      wrap.className = 'gallery-canvas-wrap';
      const canvas2d = document.createElement('canvas');
      canvas2d.width = canvasW; canvas2d.height = canvasH;
      canvas2d.style.cssText = 'width:100%;height:100%;display:block;';
      wrap.appendChild(canvas2d);

      const lbl = document.createElement('div');
      lbl.className = 'gallery-label';
      lbl.innerHTML = `<div class="gname">${displayName}</div><div class="gmeta">Z=${s.z} · CN=${s.cn} · APF=${s.apf}</div>`;
      card.appendChild(wrap);
      card.appendChild(lbl);
      container.appendChild(card);
      observer.observe(card);

      const gScene = new THREE.Scene();
      gScene.add(new THREE.AmbientLight(0x3040a0, 0.8));
      const gdl1=new THREE.DirectionalLight(0xffffff,1.0); gdl1.position.set(6,8,6); gScene.add(gdl1);
      const gdl2=new THREE.DirectionalLight(0x00d4ff,0.2); gdl2.position.set(0,0,10); gScene.add(gdl2);
      // Same orientation as in the Structures tab: c points up.
      const gGroup = new THREE.Group();
      buildStructureInScene(key, gGroup);
      alignGroupToY(new THREE.Vector3(...latticeVectors(s)[2]), gGroup);
      gScene.add(gGroup);

      const gCamera = new THREE.PerspectiveCamera(42, canvasW/canvasH, 0.1, 200);
      // Distance at which the whole block fits in the card, whatever its direction.
      const extent = Math.max(...gGroup.children.map(o => o.position.length())) + 0.13*CS;
      const gOrb = { theta: 0.6+(ki%5)*0.1, phi: 1.1, r: extent/Math.sin(THREE.MathUtils.degToRad(21)) };
      galleryItems.current.push({ scene:gScene, camera:gCamera, orb:gOrb, canvas2d });
    });

    let frameIdx = 0;
    function galleryLoop() {
      if (!galleryActive.current) return;
      galleryRAF.current = requestAnimationFrame(galleryLoop);
      if (autoRotRef.current) galleryItems.current.forEach(g => { g.orb.theta += 0.003; });
      const BATCH = 4;
      for (let b=0; b<BATCH; b++) {
        const i = (frameIdx+b) % galleryItems.current.length;
        if (!visibleSet.has(i) && galleryItems.current.length > BATCH*2) continue;
        const g = galleryItems.current[i];
        const r = g.orb.r;
        g.camera.position.set(r*Math.sin(g.orb.phi)*Math.sin(g.orb.theta),r*Math.cos(g.orb.phi),r*Math.sin(g.orb.phi)*Math.cos(g.orb.theta));
        g.camera.lookAt(0,0,0);
        gRenderer.render(g.scene, g.camera);
        const ctx = g.canvas2d.getContext('2d');
        ctx.clearRect(0,0,canvasW,canvasH);
        ctx.drawImage(gRenderer.domElement,0,0,canvasW,canvasH);
      }
      frameIdx = (frameIdx+BATCH) % galleryItems.current.length;
    }
    galleryLoop();

    return () => {
      observer.disconnect();
      disposeGallery();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab, tabSwitchKey, galleryCellSize, lang]);

  function buildStructureInScene(key, targetScene) {
    const s = STRUCTS[key];
    const N = galleryCellSize;
    const reps = Array.from({length:N},(_,i)=>i);
    const offset = (N-1)/2;
    reps.forEach(ix=>reps.forEach(iy=>reps.forEach(iz=>{
      let ox,oy,oz;
      if (s.lv) {
        const [a1,a2,a3]=s.lv;
        ox=(ix-offset)*a1[0]+(iy-offset)*a2[0]+(iz-offset)*a3[0];
        oy=(ix-offset)*a1[1]+(iy-offset)*a2[1]+(iz-offset)*a3[1];
        oz=(ix-offset)*a1[2]+(iy-offset)*a2[2]+(iz-offset)*a3[2];
      } else {
        const ax=s.ax||1,ay=s.ay||1,az=s.az||1;
        ox=(ix-offset)*CS*ax; oy=(iy-offset)*CS*ay; oz=(iz-offset)*CS*az;
      }
      if (s.lv) {
        const [a1,a2,a3]=s.lv;
        const pivX=0.5*(a1[0]+a2[0]+a3[0]);
        const pivY=0.5*(a1[1]+a2[1]+a3[1]);
        const pivZ=0.5*(a1[2]+a2[2]+a3[2]);
        function gCorner(f1,f2,f3){return new THREE.Vector3(f1*a1[0]+f2*a2[0]+f3*a3[0]-pivX+ox,f1*a1[1]+f2*a2[1]+f3*a3[1]-pivY+oy,f1*a1[2]+f2*a2[2]+f3*a3[2]-pivZ+oz);}
        const c000=gCorner(0,0,0),c100=gCorner(1,0,0),c010=gCorner(0,1,0),c001=gCorner(0,0,1);
        const c110=gCorner(1,1,0),c101=gCorner(1,0,1),c011=gCorner(0,1,1),c111=gCorner(1,1,1);
        const edges=[[c000,c100],[c000,c010],[c000,c001],[c110,c100],[c110,c010],[c110,c111],[c101,c100],[c101,c001],[c101,c111],[c011,c010],[c011,c001],[c011,c111]];
        const mat=new THREE.LineBasicMaterial({color:EDGE_COLOR,opacity:0.85,transparent:true});
        edges.forEach(([p1,p2])=>targetScene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1,p2]),mat)));
      } else {
        const ax=s.ax||1,ay=s.ay||1,az=s.az||1;
        const wf=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(CS*ax,CS*ay,CS*az)),new THREE.LineBasicMaterial({color:EDGE_COLOR,opacity:0.85,transparent:true}));
        wf.position.set(ox,oy,oz); targetScene.add(wf);
      }
      const meshes=s.atoms.map(a=>{
        const col=a.c||s.color||0x4fc3f7;
        const mat=new THREE.MeshPhongMaterial({color:col,shininess:100,specular:0x333355,emissive:new THREE.Color(col).multiplyScalar(0.05)});
        const mesh=new THREE.Mesh(new THREE.SphereGeometry(0.13*CS,20,16),mat);
        mesh.position.copy(worldPos(a.f,ox,oy,oz,s));
        targetScene.add(mesh);
        return mesh;
      });
      if (showBonds && CUBIC_STRUCT_KEYS.includes(key)) drawBonds(s, meshes, s.atoms, targetScene);
    })));
  }

  // ── Saved preferences and address of the page ─────────────────────────────
  useEffect(() => {
    const store = window.localStorage;
    let link = {};
    try {
      const theme0 = store.getItem('crystaledu-theme');
      if (theme0 === 'light' || theme0 === 'dark') setTheme(theme0);
      else if (window.matchMedia('(prefers-color-scheme: light)').matches) setTheme('light');

      const p = JSON.parse(store.getItem('crystaledu_prefs') || '{}') || {};
      if (p.lang === 'fr' || p.lang === 'en') setLang(p.lang);
      if (p.struct && STRUCTS[p.struct]) setStructKey(p.struct);
      if (p.cellSize) {
        const clamp = (v) => Math.max(1, Math.min(MAX_CELL_REPS, Math.round(Number(v)) || 1));
        // A single number: preferences saved before the three axes were separate.
        const c = typeof p.cellSize === 'number' ? { x: p.cellSize, y: p.cellSize, z: p.cellSize } : p.cellSize;
        setCellSizeState({ x: clamp(c.x), y: clamp(c.y), z: clamp(c.z) });
      }
      if (p.cellSizeMode === 'custom' || p.cellSizeMode === 'preset') setCellSizeMode(p.cellSizeMode);
      if (p.showBonds === false) setShowBonds(false);
      if (p.renderMode === 'bs' || p.renderMode === 'cpk') setRenderMode(p.renderMode);
      if (p.hexPrism === true) setHexPrism(true);
      if (p.autoRot === false) setAutoRot(false);
      else if (p.autoRot === undefined && window.matchMedia('(prefers-reduced-motion: reduce)').matches) setAutoRot(false);
      if (p.millerSub === 'dir' || p.millerSub === 'plane') setMillerSub(p.millerSub);
      if (Miller.MILLER_LATTICE_KEYS.includes(p.millerLattice)) setMillerLattice(p.millerLattice);
      if (p.millerFamily === true) setMillerFamily(true);
      ;[['millerU',setMillerU],['millerV',setMillerV],['millerW',setMillerW],['millerH',setMillerH],['millerK',setMillerK],['millerL',setMillerL]]
        .forEach(([k,set]) => { if (p[k] !== undefined) set(Miller.clampIndex(p[k])); });

      // A link to a view has priority over the saved preferences.
      link = parseView(window.location.search);
      if (link.lang) setLang(link.lang);
      if (link.cells || link.struct || link.indices) {
        const c = link.cells || { x: 1, y: 1, z: 1 };
        setCellSizeState(c);
        setCellSizeMode(c.x === c.y && c.y === c.z && c.x <= 3 ? 'preset' : 'custom');
      }
      if (link.struct) {
        setStructKey(link.struct);
        setHexPrism(link.prism);
        setRenderMode(link.render || 'bs');
      }
      if (link.tab && link.tab !== 'struct') handleSwitchTab(link.tab);
      if (link.indices) {
        const [x,y,z] = link.indices;
        setMillerSub(link.sub);
        if (link.sub === 'plane') { setMillerH(x); setMillerK(y); setMillerL(z); }
        else { setMillerU(x); setMillerV(y); setMillerW(z); }
        setMillerLattice(link.lattice);
        setMillerFamily(link.family);
        setMillerOrigin(link.origin);
        setMillerOriginMode(link.origin.every(o => o === 0 || o === 1) ? 'preset' : 'custom');
      }
      if (link.operation) {
        setSelectedOperation(link.operation);
        setSelectedAxis(SYMMETRY_OPERATIONS[link.operation].axis || 'c');
      }
    } catch (e) {
      console.warn('CrystalEdu: saved preferences could not be read', e);
    }
    setPrefsReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!prefsReady) return;
    try {
      localStorage.setItem('crystaledu_prefs', JSON.stringify({
        struct:structKey, cellSize, cellSizeMode, showBonds, renderMode, hexPrism, autoRot, lang,
        millerSub, millerLattice, millerFamily, millerU, millerV, millerW, millerH, millerK, millerL,
      }));
    } catch (e) { /* private window: nothing is saved */ }
  }, [prefsReady, structKey, cellSize, cellSizeMode, showBonds, renderMode, hexPrism, autoRot, lang, millerSub, millerLattice, millerFamily, millerU, millerV, millerW, millerH, millerK, millerL]);

  const viewAddress = formatView({
    tab: currentTab, struct: structKey, prism: hexPrism, render: renderMode, cells: cellSize,
    sub: millerSub, indices: millerSub === 'plane' ? millerPlane : millerDir, lattice: millerLattice, family: millerFamily, origin: millerOrigin,
    operation: selectedOperation, lang,
  });
  // The address bar follows the view. A plain visit keeps the plain address until
  // the first change.
  useEffect(() => {
    if (!prefsReady) return;
    if (firstLinkRef.current === null) firstLinkRef.current = viewAddress;
    if (!window.location.search && viewAddress === firstLinkRef.current) return;
    window.history.replaceState(null, '', viewAddress);
  }, [prefsReady, viewAddress]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}${viewAddress}`);
      setLinkState('done');
    } catch {
      setLinkState('failed');
    }
    setTimeout(() => setLinkState('idle'), 2500);
  }

  // ── Reset camera ──────────────────────────────────────────────────────────
  function resetCam() {
    // Camera pull-back distance is driven by the largest axis's repeat
    // count, so an asymmetric supercell (e.g. 3x1x1) still fits in frame.
    const maxCellN = Math.max(cellSize.x, cellSize.y, cellSize.z);
    if (currentTab==='miller') {
      const longest = Math.max(...Miller.latticeOf(millerLattice).map(v => Math.hypot(...v)))/CS;
      setDefaultOrbit(1.15, 0.75, 14.5 + 5*(longest-1) + (maxCellN-1)*10);
    }
    else if (currentTab==='symmetry') setDefaultOrbit(1.05, 0.55, 24 + (maxCellN-1)*2);
    else if (hexPrism && HEX_PRISM_KEYS.includes(structKey)) setDefaultOrbit(1.05, 0.8, 18);
    else setDefaultOrbit(1.05, 0.55, 14 + (maxCellN-1)*12);
    applyOrbit();
  }

  // ─── RENDER ───────────────────────────────────────────────────────────────
  // The side panel (computer) and the drawer (phone) show the same controls: one
  // list of properties for both, so that neither can miss one.
  const controls = {
    struct: () => (
      <StructControls
        t={t} lang={lang}
        structKey={structKey} onStructChange={setStructKey}
        hexPrism={hexPrism} onHexPrism={setHexPrism}
        cellSize={cellSize} onCellSize={setCellPreset}
        cellSizeMode={cellSizeMode} onCellSizeModeChange={setCellSizeMode} onCellAxisChange={setCellAxis}
        showBonds={showBonds} onBonds={setShowBonds}
        renderMode={renderMode} onRenderMode={setRenderMode}
        structInfo={buildStructInfo(structKey)}
      />
    ),
    miller: () => (
      <MillerControls
        t={t}
        lattice={millerLattice} onLattice={setMillerLattice}
        millerSub={millerSub} onSubTab={setMillerSub}
        cellSize={cellSize} onCells={setCellPreset}
        cellSizeMode={cellSizeMode} onCellSizeModeChange={setCellSizeMode} onCellAxisChange={setCellAxis}
        millerOrigin={millerOrigin} onOriginAxisChange={setMillerOriginAxis}
        onOrigin={(str) => { setMillerOriginMode('preset'); setMillerOrigin(str.split(',').map(Number)); }}
        originMode={millerOriginMode}
        onOriginModeChange={(mode) => {
          setMillerOriginMode(mode);
          // The list of corners cannot show a fractional origin.
          if (mode === 'preset' && !millerOrigin.every(o => o === 0 || o === 1)) setMillerOrigin([0,0,0]);
        }}
        direction={millerDir}
        onDirection={([u,v,w]) => { setMillerU(u); setMillerV(v); setMillerW(w); }}
        plane={millerPlane}
        onPlane={([h,k,l]) => { setMillerH(h); setMillerK(k); setMillerL(l); }}
        family={millerFamily} onFamily={setMillerFamily}
        info={buildMillerInfo()}
      />
    ),
    symmetry: () => (
      <SymmetryControls
        t={t}
        selectedOperation={selectedOperation} onOperationSelect={handleOperationSelect}
        selectedAxis={selectedAxis} onAxisSelect={handleAxisSelect} axisAutoSynced={axisAutoSynced}
        onReset={handleSymmetryReset} onUndo={handleSymmetryUndo}
        operationsLog={operationsLog}
        stepMode={stepMode} onStepModeToggle={handleStepModeToggle} stepFreshEntry={stepFreshEntry}
        selectedAngle={selectedAngle} onAngleChange={setSelectedAngle}
        angleMode={angleMode} onAngleModeChange={setAngleMode}
        onApplyRotation={applyRotation} onApplyInversion={applyInversion} onSavePosition={savePosition}
        animationSpeed={animationSpeed} onAnimationSpeedChange={setAnimationSpeed}
      />
    ),
    gallery: () => <GalleryControls t={t} galleryCellSize={galleryCellSize} onCellChange={setGalleryCellSize} />,
  }[currentTab];

  const copyLinkButton = (
    <button className="ov-btn" onClick={copyLink}>
      <span aria-live="polite">{linkState === 'done' ? t('linkCopied') : linkState === 'failed' ? t('linkCopyFailed') : t('btnCopyLink')}</span>
    </button>
  );

  return (
    <div style={{display:'flex',flexDirection:'column',height:'100dvh',overflow:'hidden',background:'var(--bg)',color:'var(--text)',fontFamily:'var(--font-body)'}}>

      {/* Header */}
      <Header
        lang={lang}
        autoRot={autoRot}
        theme={theme}
        onToggleLang={() => setLang(l => l==='en'?'fr':'en')}
        onToggleAutoRot={() => setAutoRot(v => !v)}
        onToggleTheme={toggleTheme}
        onHelp={() => setHelpOpen(true)}
        t={t}
      />

      {/* App body */}
      <div style={{display:'flex',flex:1,overflow:'hidden',position:'relative'}}>

        {/* Sidebar toggle tab */}
        <button
          id="sidebar-tab"
            onClick={() => {
              setSidebarOpen(o => !o);
              if (!sidebarOpen) setIsSidebarPinned(true);
            }}
          style={{
            position:'absolute', top:'50%',
            left: sidebarOpen ? '272px' : '0',
            transform:'translateY(-50%)',
            zIndex:20, width:20, height:56,
            background:'var(--panel)', border:'1px solid var(--border)',
            borderLeft:'none', borderRadius:'0 6px 6px 0',
            cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center',
            transition:'left 0.25s ease', color:'var(--dim)', fontSize:'0.7rem',
          }}
          aria-label={t('ariaToggleSidebar')}
          aria-expanded={sidebarOpen}
        >
          <svg width="10" height="14" viewBox="0 0 10 14" fill="none"
            style={{transition:'transform 0.25s', transform: sidebarOpen?'':'rotate(180deg)'}}>
            <polyline points="7,1 2,7 7,13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Sidebar */}
        <aside style={{
          width: sidebarOpen ? '272px' : '0',
          minWidth: sidebarOpen ? '272px' : '0',
          opacity: sidebarOpen ? 1 : 0,
          visibility: sidebarOpen ? 'visible' : 'hidden', // closed: not reachable with Tab
          overflow:'hidden',
          flexShrink:0,
          background:'var(--panel)',
          borderRight:'1px solid var(--border)',
          display:'flex', flexDirection:'column',
          transition:'width 0.25s ease, opacity 0.25s ease, min-width 0.25s ease',
          overflowY:'auto',
          pointerEvents: sidebarOpen ? 'auto' : 'none',
        }}>
          {/* Tab nav */}
          <nav style={{display:'flex',flexDirection:'column',borderBottom:'1px solid var(--border)'}} aria-label={t('labelControls')}>
            {[
              { id:'struct', icon:'⬡', labelKey:'tabStruct' },
              { id:'miller', icon:'⊞', labelKey:'tabMiller' },
              { id:'symmetry', icon:'⚛', labelKey:'tabSymmetry' },
              { id:'gallery',icon:'⊟', labelKey:'tabGallery' },
            ].map(tab => (
              <button
                key={tab.id}
                className={`tab-btn${currentTab===tab.id?' active':''}`}
                aria-current={currentTab===tab.id ? 'page' : undefined}
                onClick={() => handleSwitchTab(tab.id)}
              >
                <span aria-hidden="true">{tab.icon}</span> {t(tab.labelKey)}
              </button>
            ))}
          </nav>

          {/* Panels: never drawn twice, so that a label always finds its own field */}
          {sidebarOpen && !mobileDrawerOpen && controls()}
        </aside>

        {/* Gallery viewport */}
        <main
          ref={vpGalleryRef}
          className="viewport-gallery"
          role="main"
          aria-label={t('ariaStructureGallery')}
          style={{
            display: currentTab==='gallery' ? 'grid' : 'none',
            flex:1, overflowY:'auto', padding:16,
            background:'var(--bg)',
            gridTemplateColumns:'repeat(auto-fill, minmax(220px, 1fr))',
            gap:14, alignContent:'start',
          }}
        />

        {/* Symmetry Tab - Side by Side or Stacked Layout */}
        {currentTab === 'symmetry' && (
          <main style={{
            flex:1,
            display:'flex',
            gap:16,
            padding:16,
            overflow:'hidden',
            flexDirection: isCompactMode ? 'column' : 'row',
            alignItems: 'stretch',
          }}>
            {/* 2D Stereographic Projection Panel */}
            {showSymmetryPanel ? (
              <div style={{
                flex: isCompactMode ? 1 : 2,
                minWidth:0,
                minHeight:0,
                position:'relative',
                border:'1px solid var(--border)',
                borderRadius:8,
                background:'var(--panel)',
                overflow:'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}>
                <button
                  style={{
                    position:'absolute', top:'50%', right:0,
                    transform:'translateY(-50%)', width:20, height:56,
                    border:'1px solid var(--border)', borderLeft:'none',
                    borderRadius:'0 6px 6px 0', background:'var(--panel)',
                    display:'flex', alignItems:'center', justifyContent:'center',
                    cursor:'pointer', zIndex:90
                  }}
                  aria-label={t('ariaHideSymmetryPanel')}
                  title={t('ariaHideSymmetryPanel')}
                  onClick={() => setShowSymmetryPanel(false)}
                >
                  <svg width="10" height="14" viewBox="0 0 10 14" fill="none"
                    style={{color:'var(--dim)'}}>
                    <polyline points="7,1 2,7 7,13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
                <div style={{height:'100%', width:'100%', display:'flex', flexDirection:'column'}}>
                  <div style={{padding:12, background:'var(--panel)', borderBottom:'1px solid var(--border)'}}>
                    <h2 style={{margin:0, fontSize:'14px', color:'var(--text)'}}>{t('labelStereographicProjection')}</h2>
                  </div>
                  <StereographicProjection
                    t={t}
                    selectedOperation={selectedOperation}
                    startPoint={symmetryPoint}
                    savedAtoms={savedAtoms}
                    previewAtom={previewAtom}
                    currentBasePoint={currentBasePoint}
                    stepMode={stepMode}
                    projectionZoom={projectionZoom}
                    onProjectionZoomChange={setProjectionZoom}
                  />
                </div>
              </div>
            ) : (
              <div style={{width:40, minWidth:40, display:'flex', alignItems:'center', justifyContent:'center'}}>
                <button
                  className="ov-btn"
                  style={{fontSize:'0.9rem', padding:'6px 8px', height:32, whiteSpace:'nowrap'}}
                  onClick={() => setShowSymmetryPanel(true)}
                  aria-label={t('ariaShowSymmetryPanel')}
                >
                  {t('btnShowPanel')}
                </button>
              </div>
            )}

            {/* 3D Cylinder View Panel */}
            <div style={{
              flex: showSymmetryPanel ? (isCompactMode ? 1 : 3) : 1,
              position:'relative',
              border:'1px solid var(--border)',
              borderRadius:8,
              overflow:'hidden',
              display: 'flex',
              flexDirection: 'column',
              minWidth:0,
              minHeight:0,
            }}>
              <div style={{padding:12, background:'var(--panel)', borderBottom:'1px solid var(--border)'}}>
                <h2 style={{margin:0, fontSize:'14px', color:'var(--text)'}}>{t('label3DCylinderView')}</h2>
              </div>
              <div
                ref={vpRef}
                style={{
                  width:'100%',
                  height:'calc(100% - 45px)',
                  position:'relative',
                  display: 'flex',
                  alignItems: 'stretch',
                  justifyContent: 'stretch',
                  minWidth:0,
                  minHeight:0,
                }}
              >
                {/* Overlay buttons */}
                <div style={{position:'absolute',top:10,right:10,zIndex:5,display:'flex',flexDirection:'column',gap:5}}>
                  <button className="ov-btn" onClick={resetCam} aria-label={t('ariaResetCamera')}>
                    ↺ {t('btnResetCam')}
                  </button>
                  {copyLinkButton}
                </div>

                {/* Axis labels — Symmetry section uses x/y/z instead of a/b/c */}
                <div ref={axLblXRef} className="axis-label" id="ax-lbl-x" style={{color:'var(--axis-x)',display:'none'}}>x</div>
                <div ref={axLblYRef} className="axis-label" id="ax-lbl-y" style={{color:'var(--axis-y)',display:'none'}}>y</div>
                <div ref={axLblZRef} className="axis-label" id="ax-lbl-z" style={{color:'var(--axis-z)',display:'none'}}>z</div>
              </div>
            </div>
          </main>
        )}

        {/* Other Tabs - 3D Viewport */}
        {currentTab !== 'symmetry' && (
          <main
            ref={vpRef}
            role="main"
            aria-label={t('ariaCrystalViewer')}
            style={{
                flex:1, position:'relative', overflow:'hidden', minHeight:'0',
                display: currentTab==='gallery' ? 'none' : 'flex',
                alignItems:'stretch', justifyContent:'stretch',
            }}
          >
            {/* Overlay buttons */}
            <div style={{position:'absolute',top:10,right:10,zIndex:5,display:'flex',flexDirection:'column',gap:5}}>
              <button className="ov-btn" onClick={resetCam} aria-label={t('ariaResetCamera')}>
                ↺ {t('btnResetCam')}
              </button>
              {copyLinkButton}
              {isCompactMode && !sidebarOpen && (
                <button
                  className="ov-btn"
                  onClick={() => { setSidebarOpen(true); setIsSidebarPinned(true); }}
                  aria-label={t('btnShowControls')}
                >
                  {t('btnShowControls')}
                </button>
              )}
            </div>

            {/* Axis labels */}
            <div ref={axLblXRef} className="axis-label" id="ax-lbl-x" style={{color:'var(--axis-x)',display:'none'}}>a</div>
            <div ref={axLblYRef} className="axis-label" id="ax-lbl-y" style={{color:'var(--axis-y)',display:'none'}}>b</div>
            <div ref={axLblZRef} className="axis-label" id="ax-lbl-z" style={{color:'var(--axis-z)',display:'none'}}>c</div>

            {/* Hints — styled via the .hint / .keyboard-hint classes in
                globals.css (which also handle wrapping/shrinking on small
                screens), not inline styles, so those responsive rules
                actually apply. */}
            <div className="hint">
              <span className="for-mouse">{t('hint')}</span>
              <span className="for-touch">{t('hintTouch')}</span>
            </div>
            <div className="keyboard-hint">
              {t(currentTab === 'struct' ? 'keyboardHint' : 'keyboardHint3D')}
            </div>
          </main>
        )}
      </div>

      {/* Footer */}
      <Footer onFeedback={() => setFeedbackOpen(true)} t={t} />

      {/* Mobile bottom nav */}
      <MobileNav
        activeTab={currentTab}
        onTab={handleSwitchTab}
        onOpenDrawer={() => setMobileDrawerOpen(o => !o)}
        t={t}
      />

      {/* Mobile drawer */}
      <MobileDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        t={t}
      >
        {mobileDrawerOpen && controls()}
      </MobileDrawer>

      {/* Feedback modal */}
      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        t={t}
      />

      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} t={t} />
    </div>
  );
}
