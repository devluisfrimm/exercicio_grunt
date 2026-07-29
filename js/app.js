(function () {
  'use strict';

  // ---------------------------------------------------------------
  // Cena 3D do sistema solar (fundo)
  // ---------------------------------------------------------------
  var canvas = document.getElementById('solar-system');
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(0, 22, 42);
  camera.lookAt(0, 0, 0);

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio || 1);

  scene.add(new THREE.AmbientLight(0x404040, 1.2));
  var sunLight = new THREE.PointLight(0xffffff, 2, 0, 0.4);
  scene.add(sunLight);

  // Estrelas de fundo
  (function addStars() {
    var starGeometry = new THREE.BufferGeometry();
    var starCount = 800;
    var positions = new Float32Array(starCount * 3);
    for (var i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 400;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 400;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 400;
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var starMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.6 });
    scene.add(new THREE.Points(starGeometry, starMaterial));
  })();

  // Sol
  var sun = new THREE.Mesh(
    new THREE.SphereGeometry(3, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0xffcc33 })
  );
  scene.add(sun);

  // Planetas: raio da orbita, tamanho, cor, velocidade angular (visual),
  // periodo orbital real em dias e longitude media na epoca J2000 (graus),
  // usados para calcular a posicao real do planeta em uma data especifica.
  var planetData = [
    { name: 'mercurio', orbit: 6, size: 0.4, color: 0xaaaaaa, speed: 0.9, periodDays: 87.969, epochLongitudeDeg: 252.25084 },
    { name: 'venus', orbit: 8.5, size: 0.7, color: 0xe0c080, speed: 0.7, periodDays: 224.701, epochLongitudeDeg: 181.97973 },
    { name: 'terra', orbit: 11.5, size: 0.75, color: 0x3d7dd8, speed: 0.55, periodDays: 365.256, epochLongitudeDeg: 100.46435 },
    { name: 'marte', orbit: 14, size: 0.55, color: 0xc1440e, speed: 0.45, periodDays: 686.98, epochLongitudeDeg: 355.45332 },
    { name: 'jupiter', orbit: 19, size: 1.6, color: 0xd8ae82, speed: 0.28, periodDays: 4332.589, epochLongitudeDeg: 34.40438 },
    { name: 'saturno', orbit: 24, size: 1.35, color: 0xead6a8, speed: 0.22, periodDays: 10759.22, epochLongitudeDeg: 49.94432 },
    { name: 'urano', orbit: 28, size: 1.0, color: 0x9fe3e3, speed: 0.16, periodDays: 30685.4, epochLongitudeDeg: 313.23218 },
    { name: 'netuno', orbit: 32, size: 0.95, color: 0x3f54ba, speed: 0.12, periodDays: 60189.0, epochLongitudeDeg: 304.88003 }
  ];

  var J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
  var MS_PER_DAY = 86400000;

  var planets = planetData.map(function (data) {
    var pivot = new THREE.Object3D();
    scene.add(pivot);

    var mesh = new THREE.Mesh(
      new THREE.SphereGeometry(data.size, 24, 24),
      new THREE.MeshStandardMaterial({ color: data.color })
    );
    mesh.position.x = data.orbit;
    pivot.add(mesh);

    var orbitCurve = new THREE.EllipseCurve(0, 0, data.orbit, data.orbit);
    var orbitPoints = orbitCurve.getPoints(128);
    var orbitGeometry = new THREE.BufferGeometry().setFromPoints(
      orbitPoints.map(function (p) { return new THREE.Vector3(p.x, 0, p.y); })
    );
    var orbitLine = new THREE.LineLoop(
      orbitGeometry,
      new THREE.LineBasicMaterial({ color: 0x444466, transparent: true, opacity: 0.4 })
    );
    scene.add(orbitLine);

    pivot.rotation.x = Math.PI / 2;
    pivot.rotation.z = Math.random() * Math.PI * 2;

    return {
      pivot: pivot,
      mesh: mesh,
      speed: data.speed,
      name: data.name,
      orbit: data.orbit,
      size: data.size,
      periodDays: data.periodDays,
      epochLongitudeDeg: data.epochLongitudeDeg
    };
  });

  var earthEntry = planets.filter(function (p) { return p.name === 'terra'; })[0];

  // Lua orbitando a Terra
  var moonPivot = new THREE.Object3D();
  earthEntry.mesh.add(moonPivot);
  var moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 20, 20),
    new THREE.MeshStandardMaterial({ color: 0xcfcfcf })
  );
  moonMesh.position.x = 1.6;
  moonPivot.add(moonMesh);

  var moonAngle = 0;
  var isPaused = false;

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);

  function animate() {
    requestAnimationFrame(animate);
    if (!isPaused) {
      planets.forEach(function (p) {
        p.pivot.rotation.y += p.speed * 0.01;
      });
      moonAngle += 0.02;
      moonPivot.rotation.y = moonAngle;
    }
    renderer.render(scene, camera);
  }
  animate();

  // Posiciona a lua conforme a fase calculada (0 a 1 -> 0 a 2*PI)
  function setMoonPhaseAngle(fraction) {
    moonAngle = fraction * Math.PI * 2;
    moonPivot.rotation.y = moonAngle;
  }

  // Calcula o angulo orbital real (em radianos) de um planeta em uma data
  function planetAngleForDate(planet, date) {
    var daysSinceEpoch = (date.getTime() - J2000) / MS_PER_DAY;
    var degrees = planet.epochLongitudeDeg + (360 / planet.periodDays) * daysSinceEpoch;
    degrees = ((degrees % 360) + 360) % 360;
    return degrees * (Math.PI / 180);
  }

  // Trava a rotacao dos planetas nas posicoes correspondentes a data escolhida
  function freezeSolarSystemAtDate(date) {
    planets.forEach(function (p) {
      p.pivot.rotation.y = planetAngleForDate(p, date);
    });
    isPaused = true;
  }

  // ---------------------------------------------------------------
  // Calculo de idade
  // ---------------------------------------------------------------
  function parseBirthDate(value) {
    var match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
    if (!match) {
      return null;
    }
    var day = parseInt(match[1], 10);
    var month = parseInt(match[2], 10);
    var year = parseInt(match[3], 10);
    var date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day ||
      date > new Date()
    ) {
      return null;
    }
    return date;
  }

  function calculateAge(birthDate) {
    var today = new Date();
    var years = today.getFullYear() - birthDate.getFullYear();
    var months = today.getMonth() - birthDate.getMonth();
    var days = today.getDate() - birthDate.getDate();

    if (days < 0) {
      months -= 1;
      var lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      days += lastMonth.getDate();
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    return { years: years, months: months, days: days };
  }

  // ---------------------------------------------------------------
  // Calculo da fase lunar (algoritmo de Conway)
  // Retorna fração de 0 a 1 (0 = lua nova, 0.5 = lua cheia)
  // ---------------------------------------------------------------
  function moonPhaseFraction(date) {
    var year = date.getFullYear();
    var month = date.getMonth() + 1;
    var day = date.getDate();

    var r = year % 100;
    r %= 19;
    if (r > 9) {
      r -= 19;
    }
    r = ((r * 11) % 30) + month + day;
    if (month < 3) {
      r += 2;
    }
    r -= (year < 2000) ? 4 : 8.3;
    r = Math.floor(r + 0.5) % 30;
    if (r < 0) {
      r += 30;
    }
    return r / 30;
  }

  function moonPhaseName(fraction) {
    var index = Math.floor(fraction * 8 + 0.5) % 8;
    var names = [
      'Lua Nova',
      'Lua Crescente (Crescente Côncava)',
      'Quarto Crescente',
      'Lua Crescente Gibosa',
      'Lua Cheia',
      'Lua Minguante Gibosa',
      'Quarto Minguante',
      'Lua Minguante (Minguante Côncava)'
    ];
    return names[index];
  }

  function renderMoonVisual(fraction) {
    var el = document.getElementById('moon-visual');
    var illumination = (1 - Math.cos(fraction * Math.PI * 2)) / 2;
    var lightPercent = Math.round(illumination * 100);
    var wanning = fraction > 0.5;
    var direction = wanning ? 'to left' : 'to right';
    el.style.background =
      'radial-gradient(circle at 50% 50%, #eaeaea 0%, #b7b7b7 60%, #8a8a8a 100%)';
    el.style.backgroundImage =
      'linear-gradient(' + direction + ', rgba(0,0,0,0.85) ' + (100 - lightPercent) + '%, transparent ' + (100 - lightPercent) + '%), ' +
      'radial-gradient(circle at 50% 50%, #eaeaea 0%, #b7b7b7 60%, #8a8a8a 100%)';
  }

  // ---------------------------------------------------------------
  // Formulario
  // ---------------------------------------------------------------
  var form = document.getElementById('birth-form');
  var resultSection = document.getElementById('result');
  var errorMessage = document.getElementById('error-message');
  var contentPanel = document.getElementById('content-panel');
  var birthDateInput = document.getElementById('birth-date');
  var resetButton = document.getElementById('reset-button');

  // Mascara de digitacao: aceita somente numeros e insere "/" em dd/mm/aaaa
  birthDateInput.addEventListener('input', function (event) {
    var digits = event.target.value.replace(/\D/g, '').slice(0, 8);
    var formatted = digits;
    if (digits.length > 4) {
      formatted = digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4);
    } else if (digits.length > 2) {
      formatted = digits.slice(0, 2) + '/' + digits.slice(2);
    }
    event.target.value = formatted;
  });

  resetButton.addEventListener('click', function () {
    form.reset();
    resultSection.classList.add('hidden');
    errorMessage.classList.add('hidden');
    contentPanel.classList.remove('result-mode');
    isPaused = false;
    birthDateInput.focus();
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var input = birthDateInput.value;
    var birthDate = parseBirthDate(input);

    if (!birthDate) {
      errorMessage.classList.remove('hidden');
      resultSection.classList.add('hidden');
      return;
    }
    errorMessage.classList.add('hidden');

    var age = calculateAge(birthDate);
    var fraction = moonPhaseFraction(birthDate);

    document.getElementById('age-years').textContent = age.years;
    document.getElementById('age-months').textContent = age.months;
    document.getElementById('age-days').textContent = age.days;
    document.getElementById('moon-phase-name').textContent = moonPhaseName(fraction);
    renderMoonVisual(fraction);
    setMoonPhaseAngle(fraction);
    freezeSolarSystemAtDate(birthDate);

    resultSection.classList.remove('hidden');
    contentPanel.classList.add('result-mode');
  });
})();
