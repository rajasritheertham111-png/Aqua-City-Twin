import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

document.addEventListener('DOMContentLoaded', () => {

    // --- Authentication Logic & Eye Icon ---
    const loginForm = document.getElementById('login-form');
    const loginScreen = document.getElementById('login-screen');
    const dashboardScreen = document.getElementById('dashboard-screen');
    const errorMsg = document.getElementById('error-msg');
    const togglePassword = document.getElementById('toggle-password');
    const passwordInput = document.getElementById('password');

    const eyeOpen = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    const eyeClosed = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

    let isPassHidden = true;
    togglePassword.addEventListener('click', (e) => {
        e.preventDefault();
        isPassHidden = !isPassHidden;
        // Apply strictly
        passwordInput.setAttribute('type', isPassHidden ? 'password' : 'text');
        passwordInput.type = isPassHidden ? 'password' : 'text'; // Double assign for safe cross-browser fallback

        togglePassword.innerHTML = isPassHidden ? eyeOpen : eyeClosed;
    });

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = document.getElementById('username').value;
        const pass = passwordInput.value;

        if (user === 'Rajasri' && pass === 'LabEngineer@24') {
            errorMsg.classList.add('hidden');
            loginScreen.classList.remove('active');
            dashboardScreen.classList.remove('hidden');
            dashboardScreen.classList.add('active');
            init3DViewer();
        } else {
            errorMsg.classList.remove('hidden');
        }
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
        dashboardScreen.classList.remove('active');
        dashboardScreen.classList.add('hidden');
        loginScreen.classList.add('active');
        passwordInput.value = '';
    });

    // --- 3D Viewer Logic (Three.js) ---
    let waterPlane;
    let isDrillActive = false;
    let drillInterval;
    let cityGroup; // to clear/remake buildings based on region

    function init3DViewer() {
        const simCanvas = document.getElementById('simulation-canvas');
        if (!simCanvas) return;

        const overlay = document.getElementById('sim-loading');
        overlay.classList.remove('hidden');

        // Setup ThreeJS Engine Concept
        const renderer = new THREE.WebGLRenderer({ canvas: simCanvas, antialias: true, alpha: true });
        const width = simCanvas.parentElement.clientWidth;
        const height = simCanvas.parentElement.clientHeight;
        renderer.setSize(width, height);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color('#050a15'); // default background

        const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
        camera.position.set(60, 50, 60);

        // OrbitControls for MANUAL dragging/rotating
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.05;
        controls.maxPolarAngle = Math.PI / 2 - 0.05; // Don't let them go below ground

        const light = new THREE.DirectionalLight(0xffffff, 1);
        light.position.set(100, 200, 50);
        scene.add(light);
        scene.add(new THREE.AmbientLight(0x404040, 2)); // soft white light

        // Procedural City Base
        const cityGeometry = new THREE.BoxGeometry(70, 2, 70);
        const cityMaterial = new THREE.MeshStandardMaterial({ color: 0x2b3a4a });
        const cityBase = new THREE.Mesh(cityGeometry, cityMaterial);
        scene.add(cityBase);

        cityGroup = new THREE.Group();
        scene.add(cityGroup);

        function createWindowTexture() {
            const canvas = document.createElement('canvas');
            canvas.width = 128;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');

            // Background (steel/glass)
            ctx.fillStyle = '#1c2431';
            ctx.fillRect(0, 0, 128, 128);

            // Draw Windows
            for (let x = 8; x < 128; x += 30) {
                for (let y = 12; y < 128; y += 20) {
                    if (Math.random() > 0.4) {
                        ctx.fillStyle = (Math.random() > 0.9) ? '#ffffff' : '#ffd700'; // Lit window
                        ctx.shadowColor = ctx.fillStyle;
                        ctx.shadowBlur = 8;
                    } else {
                        ctx.fillStyle = '#0a0f18'; // Dark window
                        ctx.shadowBlur = 0;
                    }
                    ctx.fillRect(x, y, 14, 12);
                }
            }
            const texture = new THREE.CanvasTexture(canvas);
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.magFilter = THREE.NearestFilter; // Sharp windows
            return texture;
        }

        const windowTexture = createWindowTexture();

        function generateBuildings(isMines) {
            // clear old bounds
            while (cityGroup.children.length > 0) {
                cityGroup.remove(cityGroup.children[0]);
            }

            if (isMines) {
                // Mines (Inverted shapes, rocks)
                for (let i = 0; i < 40; i++) {
                    let mesh = new THREE.Mesh(
                        new THREE.ConeGeometry(4 + Math.random() * 2, 10 + Math.random() * 10, 4),
                        new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.9 })
                    );
                    mesh.rotation.z = Math.PI; // point down like pits/drills
                    mesh.position.set((Math.random() - 0.5) * 50, -5, (Math.random() - 0.5) * 50);
                    cityGroup.add(mesh);

                    let rock = new THREE.Mesh(
                        new THREE.DodecahedronGeometry(2),
                        new THREE.MeshStandardMaterial({ color: 0x4a4035, roughness: 1.0 })
                    );
                    rock.position.set((Math.random() - 0.5) * 60, 2, (Math.random() - 0.5) * 60);
                    cityGroup.add(rock);
                }
            } else {
                // City Urban Buildings Blocks - REALISTIC
                for (let i = 0; i < 70; i++) {
                    let bH = Math.random() * 25 + 10;
                    let bW = 4 + Math.random() * 3;
                    let bD = 4 + Math.random() * 3;

                    // Building Material with procedurally generated illuminated windows
                    let mat = new THREE.MeshStandardMaterial({
                        color: 0xffffff,
                        map: windowTexture,
                        roughness: 0.2, // glass-like
                        metalness: 0.5
                    });

                    // Randomly tint some buildings slightly blue or grey
                    if (Math.random() > 0.5) mat.color.setHex(0xbcd2e8);

                    // Base block
                    let mesh = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bD), mat);

                    // Texture mapping scale based on geometry
                    let winTex = windowTexture.clone();
                    winTex.repeat.set(bW / 4, bH / 4);
                    mat.map = winTex;

                    mesh.position.set((Math.random() - 0.5) * 55, bH / 2, (Math.random() - 0.5) * 55);
                    cityGroup.add(mesh);

                    // Add a smaller roof/antenna tier to 50% of the buildings to make them look like skyscrapers
                    if (Math.random() > 0.5) {
                        let roofW = bW * 0.6;
                        let roofH = 2 + Math.random() * 4;
                        let roofMat = new THREE.MeshStandardMaterial({ color: 0x222222 }); // Dark concrete roof block
                        let roof = new THREE.Mesh(new THREE.BoxGeometry(roofW, roofH, roofW), roofMat);
                        roof.position.set(mesh.position.x, bH + (roofH / 2), mesh.position.z);
                        cityGroup.add(roof);
                    }
                }
            }
        }

        generateBuildings(false); // default City

        // Water Plane (Dynamic)
        const waterGeo = new THREE.PlaneGeometry(80, 80);
        const waterMat = new THREE.MeshStandardMaterial({
            color: 0x00d2ff,
            transparent: true,
            opacity: 0.6,
            side: THREE.DoubleSide
        });
        waterPlane = new THREE.Mesh(waterGeo, waterMat);
        waterPlane.rotation.x = -Math.PI / 2;
        waterPlane.position.y = 0.1; // Baseline water
        scene.add(waterPlane);

        // Render Loop (Without Auto-Rotation)
        function animate() {
            requestAnimationFrame(animate);
            controls.update(); // only move when user drag
            renderer.render(scene, camera);
        }
        animate();

        // Responsive resize
        window.addEventListener('resize', () => {
            const w = simCanvas.parentElement.clientWidth;
            const h = simCanvas.parentElement.clientHeight;
            renderer.setSize(w, h);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        });

        setTimeout(() => overlay.classList.add('hidden'), 500);

        // Bind UI Controls
        const waterSlider = document.getElementById('water-slider');
        const waterValue = document.getElementById('water-value');

        function updateWaterLevel(val) {
            waterValue.textContent = parseFloat(val).toFixed(1) + 'm';
            if (waterPlane) {
                // Adjust Y axis of water plane based on slider value (scaled for visual demo)
                waterPlane.position.y = (val * 1.5) + 0.1;
            }
        }

        waterSlider.addEventListener('input', (e) => {
            updateWaterLevel(e.target.value);
        });

        // Toggle MR
        document.getElementById('mr-toggle').addEventListener('change', (e) => {
            if (e.target.checked) {
                scene.background = null;
                simCanvas.style.background = 'url("https://www.transparenttextures.com/patterns/camera-noise.png"), rgba(10,10,10,0.2)';
            } else {
                scene.background = new THREE.Color('#050a15');
                simCanvas.style.background = '';
            }
        });

        // Region dropdown
        document.getElementById('region-select').addEventListener('change', (e) => {
            overlay.classList.remove('hidden');
            setTimeout(() => overlay.classList.add('hidden'), 500);

            const isMines = e.target.value === 'mines';
            generateBuildings(isMines);

            // reset water
            waterSlider.value = 0;
            updateWaterLevel(0);
        });

        // Run Drill Demo
        const drillBtn = document.getElementById('run-drill-btn');
        drillBtn.addEventListener('click', () => {
            if (isDrillActive) {
                clearInterval(drillInterval);
                isDrillActive = false;
                drillBtn.textContent = "EXECUTE EVAC DRILL";
                drillBtn.style.background = "linear-gradient(90deg, var(--primary-dark), var(--primary))";
            } else {
                isDrillActive = true;
                drillBtn.textContent = "HALT SIMULATION";
                drillBtn.style.background = "linear-gradient(90deg, #990000, #ff3366)";

                // Animate Slider automatically
                let current = parseFloat(waterSlider.value);
                drillInterval = setInterval(() => {
                    current += 0.1;
                    if (current > 15) {
                        clearInterval(drillInterval);
                        return;
                    }
                    waterSlider.value = current;
                    updateWaterLevel(current);
                }, 50);
            }
        });
    }
});
