let tecnicoCalendar = null; 
let eventoSeleccionado = null; 
let allEventos = []; 
let materialSeleccionadoParaAsignar = null;
let filtroEstadoActual = 'All'; 

document.addEventListener('DOMContentLoaded', async function () {
  if (!checkAuth()) return;

  const usuario = JSON.parse(localStorage.getItem('usuario'));

  if (usuario.rol !== 'Technician' && usuario.rol !== 'Admin') {
    alert('No tienes permisos para acceder a esta página');
    logout();
    return;
  }

  setupTecnicoNavigation();
  const logoutBtnTecnico = document.getElementById('logout-button-tecnico');
  if (logoutBtnTecnico) {
      logoutBtnTecnico.addEventListener('click', logout);
  }
  await cargarEventos();
  configurarBusqueda(); 
  configurarFiltros(); 

  const btnAbrirModalAsignar = document.querySelector('#btn-abrir-modal-asignar');
  if (btnAbrirModalAsignar) {
    btnAbrirModalAsignar.addEventListener('click', openAsignarModal);
  }

  document.getElementById('btn-cancelar-modal-asignar').addEventListener('click', () => {
    document.getElementById('modal-asignar-material').classList.remove('flex');
  });

  document.getElementById('form-asignar-material').addEventListener('submit', handleAsignarSubmit);

  document.getElementById('modal-search-material').addEventListener('input', filtrarMaterialesModal);
});

function setupTecnicoNavigation() {
  const navLinks = document.querySelectorAll('.nav-link');
  const pages = document.querySelectorAll('.page-content');

  navLinks.forEach(link => {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      const targetPage = this.getAttribute('data-page');

      navLinks.forEach(l => l.classList.remove('bg-primary/20', 'text-white'));
      this.classList.add('bg-primary/20', 'text-white');

      pages.forEach(page => page.classList.remove('active'));
      const targetElement = document.getElementById(targetPage + '-page');
      if (targetElement) {
        targetElement.classList.add('active');
      }

      if (targetPage === 'event-calendar') {
        inicializarCalendario();
      }
    });
  });

  const initialLink = document.querySelector('.nav-link[data-page="event-materials"]');
  if (initialLink) {
    initialLink.classList.add('bg-primary/20', 'text-white');
  }
}

async function cargarEventos() {
  try {
    const response = await authenticatedFetch(`${API_URL}/eventos`);
    allEventos = await response.json();

    mostrarEventosTabs(allEventos);

    if (allEventos.length > 0) {
      eventoSeleccionado = allEventos[0].id;
      await cargarMaterialesEvento(eventoSeleccionado);
    } else {
      mostrarMaterialesTabla([]);
    }

  } catch (error) {
    console.error('Error al cargar eventos:', error);
  }
}

function mostrarEventosTabs(eventos) {
  const tabsContainer = document.querySelector('#event-materials-page .border-b nav');
  if (!tabsContainer) {
    console.warn('No se encontró el contenedor de pestañas de eventos.');
    return;
  }

  if (!eventos || eventos.length === 0) {
    tabsContainer.innerHTML = '<p class="text-white/60 p-4">No hay eventos programados.</p>';
    return;
  }

  tabsContainer.innerHTML = eventos.map((evento, index) => `
        <a class="flex flex-col items-center justify-center cursor-pointer border-b-[3px] ${index === 0 ? 'border-b-primary text-white' : 'border-b-transparent text-[#a49db9]'} pb-[13px] pt-4 hover:border-b-primary/50 hover:text-white"
            data-evento-id="${evento.id}">
            <p class="text-sm font-bold leading-normal tracking-[0.015em]">${evento.title}</p>
        </a>
    `).join('');

  tabsContainer.querySelectorAll('a').forEach((tab) => {
    tab.addEventListener('click', async (e) => {
      e.preventDefault();

      tabsContainer.querySelectorAll('a').forEach(t => {
        t.classList.remove('border-b-primary', 'text-white');
        t.classList.add('border-b-transparent', 'text-[#a49db9]');
      });

      tab.classList.add('border-b-primary', 'text-white');
      tab.classList.remove('border-b-transparent', 'text-[#a49db9]');

      eventoSeleccionado = tab.dataset.eventoId;
      await cargarMaterialesEvento(eventoSeleccionado);
    });
  });
}


function inicializarCalendario() {
  const calendarEl = document.getElementById('tecnico-calendar');
  if (!calendarEl) return;

  if (!tecnicoCalendar) {
    tecnicoCalendar = new FullCalendar.Calendar(calendarEl, {
      initialView: 'dayGridMonth',
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: 'dayGridMonth,timeGridWeek,listWeek'
      },
      buttonText: {
        prev: "Ant",
        next: "Sig",
        today: "Hoy",
        month: "Mes",
        week: "Semana",
        day: "Día",
        list: "Agenda",
      },
      themeSystem: 'standard',
      height: 'auto',
      navLinks: true,
      editable: false,
      selectable: false,
      events: allEventos
    });
    tecnicoCalendar.render();
  } else {
    tecnicoCalendar.updateSize();
  }
}

async function cargarMaterialesEvento(eventoId) {
  if (!eventoId) {
    console.warn("cargarMaterialesEvento fue llamado sin eventoId");
    return;
  }
  try {
    const response = await authenticatedFetch(`${API_URL}/eventos/${eventoId}/materiales`);
    const materiales = await response.json();
    mostrarMaterialesTabla(materiales);
  } catch (error) {
    console.error('Error al cargar materiales del evento:', error);
  }
}

function mostrarMaterialesTabla(materiales) {
  const tbody = document.querySelector('#event-materials-page tbody');
  if (!tbody) return;

  if (materiales.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="p-8 text-center text-white/60">
          No hay materiales asignados a este evento
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = materiales.map(material => {
    let estadoClass = '';
    let estadoTexto = material.estado_devolucion; 

    if (material.estado_devolucion === 'Asignado') {
      estadoClass = 'bg-blue-500/20 text-blue-400';
      estadoTexto = 'Asignado'; 
    } else if (material.estado_devolucion === 'Devuelto') {
      estadoClass = 'bg-gray-500/20 text-gray-400';
      estadoTexto = 'Devuelto'; 
    } else if (material.estado_devolucion === 'Pendiente') {
      estadoClass = 'bg-yellow-500/20 text-yellow-400';
      estadoTexto = 'Pendiente'; 
    } else {
      estadoClass = 'bg-red-500/20 text-red-400';
      estadoTexto = 'Denegado'; 
    }


    return `
      <tr class="border-b border-[#2c2839] hover:bg-[#252525]" data-material-id="${material.id_material}">
        <td class="p-4 text-white">${material.nombre_material}</td>
        <td class="p-4 text-white text-center">${material.cantidad_asignada}</td>
        <td class="p-4 text-center">
          <span class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${estadoClass}">
            ${estadoTexto}
          </span>
        </td>
        <td class="p-4 flex justify-end gap-2">
          <button class="p-2 rounded-md hover:bg-primary/20" 
                  onclick="modificarCantidadAsignada(${material.id_material}, '${material.nombre_material}', ${material.cantidad_asignada}, '${material.estado_devolucion}')">
            <span class="material-symbols-outlined">edit</span>
          </button>
          
          <button class="p-2 rounded-md hover:bg-primary/20" 
                  onclick="eliminarMaterialAsignado(${material.id_material}, '${material.nombre_material}', ${material.cantidad_asignada}, '${material.estado_devolucion}')">
            <span class="material-symbols-outlined">more_vert</span>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  aplicarFiltros();
}


async function openAsignarModal() {
  if (!eventoSeleccionado) {
    alert('Por favor, selecciona un evento primero.');
    return;
  }
  const modal = document.getElementById('modal-asignar-material');
  const listContainer = document.getElementById('modal-material-list');

  listContainer.innerHTML = '<p class="text-gray-400">Cargando materiales...</p>';
  document.getElementById('modal-selected-material-name').textContent = '-- Ninguno --';
  document.getElementById('form-asignar-material').reset();
  materialSeleccionadoParaAsignar = null;
  modal.classList.add('flex');

  try {
    const response = await authenticatedFetch(`${API_URL}/materiales`);
    if (!response.ok) throw new Error('No se pudo cargar el stock');
    const materiales = await response.json();
    popularListaMateriales(materiales);
  } catch (error) {
    console.error('Error al cargar stock:', error);
    listContainer.innerHTML = `<p class="text-red-400">Error al cargar materiales: ${error.message}</p>`;
  }
}

function popularListaMateriales(materiales) {
  const listContainer = document.getElementById('modal-material-list');
  if (materiales.length === 0) {
    listContainer.innerHTML = '<p class="text-gray-400">No hay materiales en el stock.</p>';
    return;
  }
  listContainer.innerHTML = materiales.map(m => `
    <div class="material-item p-3 rounded-lg hover:bg-input-dark cursor-pointer flex justify-between" 
         data-id-material="${m.id_material}" 
         data-nombre-material="${m.nombre_material}">
      <div>
        <p class="font-bold text-white">${m.nombre_material}</p>
        <p class="text-sm text-gray-400">${m.descripcion_material || 'Sin descripción'}</p>
      </div>
      <div class="text-right">
         <p class="text-sm text-gray-300">Stock:</p>
         <p class="font-bold text-lg ${m.cantidad <= m.umbral_minimo ? 'text-yellow-400' : 'text-green-400'}">
           ${m.cantidad}
         </p>
      </div>
    </div>
  `).join('');

  listContainer.querySelectorAll('.material-item').forEach(item => {
    item.addEventListener('click', () => {
      listContainer.querySelectorAll('.material-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      materialSeleccionadoParaAsignar = item.dataset.idMaterial;
      document.getElementById('modal-selected-material-name').textContent = item.dataset.nombreMaterial;
    });
  });
}

function filtrarMaterialesModal() {
  const searchTerm = document.getElementById('modal-search-material').value.toLowerCase();
  const items = document.querySelectorAll('#modal-material-list .material-item');
  items.forEach(item => {
    const nombre = item.dataset.nombreMaterial.toLowerCase();
    if (nombre.includes(searchTerm)) {
      item.style.display = 'flex';
    } else {
      item.style.display = 'none';
    }
  });
}

async function handleAsignarSubmit(e) {
  e.preventDefault();
  const cantidad = e.target.querySelector('input[name="cantidad_asignada"]').value;

  if (!materialSeleccionadoParaAsignar) {
    alert('Debes seleccionar un material de la lista.');
    return;
  }
  if (!cantidad || parseInt(cantidad) <= 0) {
    alert('Debes ingresar una cantidad válida.');
    return;
  }

  try {
    const response = await authenticatedFetch(`${API_URL}/eventos/${eventoSeleccionado}/materiales`, {
      method: 'POST',
      body: JSON.stringify({
        material_id: parseInt(materialSeleccionadoParaAsignar),
        cantidad_asignada: parseInt(cantidad)
      })
    });

    const result = await response.json();
    if (response.ok) {
      alert('Solicitud enviada para aprobación.');
      document.getElementById('modal-asignar-material').classList.remove('flex');
      await cargarMaterialesEvento(eventoSeleccionado);
    } else {
      throw new Error(result.error || 'Error desconocido');
    }
  } catch (error) {
    console.error('Error al enviar solicitud:', error);
    alert('Error al enviar solicitud: ' + error.message);
  }
}


async function modificarCantidadAsignada(materialId, nombreMaterial, cantidadActual, estadoActual) {
  const nuevaCantidad = prompt(
    `Modificar cantidad para: ${nombreMaterial}\nCantidad actual: ${cantidadActual}\nEstado: ${estadoActual}\n\nIngrese la NUEVA cantidad total:`,
    cantidadActual
  );

  if (nuevaCantidad === null || nuevaCantidad === '') return;
  const nuevaCantidadNum = parseInt(nuevaCantidad);

  if (isNaN(nuevaCantidadNum) || nuevaCantidadNum < 0) {
    return alert('Por favor, ingresa un número válido.');
  }
  if (nuevaCantidadNum === cantidadActual) return;

  if (nuevaCantidadNum === 0) {
    eliminarMaterialAsignado(materialId, nombreMaterial, cantidadActual, estadoActual);
    return;
  }

  try {
    const response = await authenticatedFetch(`${API_URL}/eventos/${eventoSeleccionado}/materiales/${materialId}`, {
      method: 'PUT',
      body: JSON.stringify({
        nueva_cantidad: nuevaCantidadNum,
        cantidad_actual: cantidadActual,
        estado_actual: estadoActual 
      })
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error);

    alert(result.mensaje || 'Cantidad actualizada exitosamente.');
    await cargarMaterialesEvento(eventoSeleccionado);

  } catch (error) {
    console.error('Error al modificar cantidad:', error);
    alert('Error: ' + error.message);
  }
}

async function eliminarMaterialAsignado(materialId, nombreMaterial, cantidadActual, estadoActual) {
  let confirmMessage = `¿Estás seguro de que quieres eliminar la solicitud de "${nombreMaterial}"?`;

  if (estadoActual === 'Asignado' || estadoActual === 'Devuelto') {
    confirmMessage = `¿Estás seguro de que quieres eliminar TODAS las ${cantidadActual} unidades de "${nombreMaterial}"?\n\nEsta acción devolverá ${cantidadActual} al stock general.`
  }

  if (!confirm(confirmMessage)) {
    return;
  }

  try {
    const response = await authenticatedFetch(`${API_URL}/eventos/${eventoSeleccionado}/materiales/${materialId}`, {
      method: 'DELETE'
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error);

    alert(result.mensaje || 'Material eliminado del evento.');
    await cargarMaterialesEvento(eventoSeleccionado);

  } catch (error) {
    console.error('Error al eliminar material:', error);
    alert('Error: ' + error.message);
  }
}

function configurarBusqueda() {
  const searchInput = document.querySelector('#event-materials-page input[placeholder*="Buscar Materiales"]');
  if (searchInput) {
    searchInput.addEventListener('input', aplicarFiltros);
  }
}

function configurarFiltros() {
  const botonesFiltro = [
    { id: 'btn-filter-all', estado: 'All' },
    { id: 'btn-filter-stock', estado: 'Pendiente' },
    { id: 'btn-filter-assigned', estado: 'Asignado' },
    { id: 'btn-filter-returned', estado: 'Devuelto' }
  ];

  botonesFiltro.forEach(btnInfo => {
    const boton = document.getElementById(btnInfo.id);
    if (boton) {
      boton.addEventListener('click', () => {
        filtroEstadoActual = btnInfo.estado;

        document.querySelectorAll('.filter-btn').forEach(b => {
          b.classList.remove('bg-primary', 'text-white');
          b.classList.add('bg-[#2c2839]', 'hover:bg-primary/30');
        });
        boton.classList.add('bg-primary', 'text-white');
        boton.classList.remove('bg-[#2c2839]', 'hover:bg-primary/30');

        aplicarFiltros();
      });
    }
  });

  document.getElementById('btn-filter-all')?.click();
}

function aplicarFiltros() {
  const searchInput = document.querySelector('#event-materials-page input[placeholder*="Buscar Materiales"]');
  const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
  const filas = document.querySelectorAll('#event-materials-page tbody tr');

  filas.forEach(fila => {
    if (fila.querySelector('td[colspan="4"]')) {
      fila.style.display = '';
      return;
    }

    const nombre = fila.querySelector('td:first-child')?.textContent.toLowerCase();
    const coincideBusqueda = nombre && nombre.includes(searchTerm);

    let coincideEstado = false;
    if (filtroEstadoActual === 'All') {
      coincideEstado = true;
    } else {
      const estado = fila.querySelector('td:nth-child(3) span')?.textContent.trim();
      coincideEstado = (estado === filtroEstadoActual);
    }

    if (coincideBusqueda && coincideEstado) {
      fila.style.display = '';
    } else {
      fila.style.display = 'none';
    }
  });
}