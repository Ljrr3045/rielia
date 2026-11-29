import type { ProjectVisibility } from '@rielia/contracts';

export type Lang = 'es' | 'en';

export interface Bilingual {
  readonly es: string;
  readonly en: string;
}

export const copy = {
  common: {
    skip: { es: 'Ir al contenido', en: 'Skip to content' },
    home: { es: 'Inicio', en: 'Home' },
    workspace: { es: 'Espacio', en: 'Workspace' },
    workspaces: { es: 'Espacios', en: 'Workspaces' },
    projects: { es: 'Proyectos', en: 'Projects' },
    project: { es: 'Proyecto', en: 'Project' },
    task: { es: 'Tarea', en: 'Task' },
    tasks: { es: 'Tareas', en: 'Tasks' },
    archived: { es: 'Archivados', en: 'Archived' },
    archivedTask: { es: 'Tarea archivada', en: 'Archived task' },
    active: { es: 'Activos', en: 'Active' },
    all: { es: 'Todos', en: 'All' },
    refresh: { es: 'Actualizar', en: 'Refresh' },
    retry: { es: 'Reintentar', en: 'Retry' },
    cancel: { es: 'Cancelar', en: 'Cancel' },
    close: { es: 'Cerrar', en: 'Close' },
    save: { es: 'Guardar', en: 'Save' },
    saving: { es: 'Guardando…', en: 'Saving…' },
    edit: { es: 'Editar', en: 'Edit' },
    create: { es: 'Crear', en: 'Create' },
    loading: { es: 'Cargando…', en: 'Loading…' },
    dismiss: { es: 'Cerrar aviso', en: 'Dismiss notice' },
    confirm: { es: 'Confirmar', en: 'Confirm' },
    back: { es: 'Volver', en: 'Back' },
    backToProject: { es: 'Volver al proyecto', en: 'Back to project' },
    menu: { es: 'Abrir navegación', en: 'Open navigation' },
    closeMenu: { es: 'Cerrar navegación', en: 'Close navigation' },
    language: { es: 'Idioma', en: 'Language' },
    account: { es: 'Cuenta en otra pestaña', en: 'Account in a new tab' },
    required: { es: 'Obligatorio', en: 'Required' },
    optional: { es: 'Opcional', en: 'Optional' },
    none: { es: 'Ninguno', en: 'None' },
    unknown: { es: 'Sin datos', en: 'Unknown' },
    error: { es: 'No se pudo completar la operación', en: 'The operation could not be completed' },
    retrySave: { es: 'Reintentar guardado', en: 'Retry save' },
    discardDraft: { es: 'Descartar borrador', en: 'Discard draft' },
    keepEditing: { es: 'Seguir editando', en: 'Keep editing' },
    loadMore: { es: 'Cargar más', en: 'Load more' },
    notAvailable: { es: 'No disponible en esta versión', en: 'Not available in this release' },
    timestamp: { es: 'Guardado', en: 'Saved' },
  },
  header: {
    eyebrow: { es: 'Rielia · Proyectos y tareas', en: 'Rielia · Projects and tasks' },
    projectsTitle: { es: 'Proyectos', en: 'Projects' },
    projectsLede: {
      es: 'Organiza el trabajo visible del espacio actual. Abre un proyecto para crear tareas, editarlas y revisar lo archivado.',
      en: 'Organize the current workspace’s visible work. Open a project to create tasks, edit them, and review archived work.',
    },
    projectFallback: { es: 'Proyecto', en: 'Project' },
    workspaceFallback: { es: 'Espacio actual', en: 'Current workspace' },
    workspaceSelector: { es: 'Espacio actual', en: 'Current workspace' },
    noWorkspace: { es: 'Sin espacio', en: 'No workspace' },
  },
  status: {
    loadingTitle: { es: 'Cargando proyectos y tareas…', en: 'Loading projects and tasks…' },
    loadingBody: {
      es: 'Comprobando la sesión, el espacio actual y el acceso a los proyectos.',
      en: 'Checking the session, current workspace, and project access.',
    },
    disabledTitle: { es: 'Identidad desactivada', en: 'Identity disabled' },
    disabledBody: {
      es: 'Esta instalación no tiene la identidad habilitada. Los proyectos y las tareas no están disponibles hasta configurarla.',
      en: 'Identity is not enabled for this installation. Projects and tasks are unavailable until it is configured.',
    },
    signedOutTitle: { es: 'Sin sesión activa', en: 'No active session' },
    signedOutBody: {
      es: 'Inicia sesión para ver los proyectos del espacio, crear tareas o recuperar un borrador.',
      en: 'Sign in to view the workspace projects, create tasks, or recover a draft.',
    },
    signIn: { es: 'Iniciar sesión', en: 'Sign in' },
    signInNewTab: { es: 'Iniciar sesión en otra pestaña', en: 'Sign in in a new tab' },
    signInReturn: {
      es: 'Después de iniciar sesión, vuelve a esta página y pulsa Actualizar.',
      en: 'After signing in, return to this page and choose Refresh.',
    },
    signInReturnMemory: {
      es: 'Después de iniciar sesión en la otra pestaña, vuelve aquí y pulsa Actualizar. No recargues esta pestaña: el borrador solo existe en su memoria y se perdería.',
      en: 'After signing in in the other tab, return here and choose Refresh. Do not reload this tab: the draft exists only in its memory and would be lost.',
    },
    memoryKept: {
      es: 'El borrador se conserva solo en esta pestaña. Si la cierras o la recargas, tendrás que empezar de nuevo.',
      en: 'The draft is kept only in this tab. If you close or reload it, you will need to start again.',
    },
    errorTitle: { es: 'No se pudieron cargar los proyectos', en: 'Projects could not be loaded' },
    errorBody: {
      es: 'No se pudo conectar con el servicio. Comprueba la conexión y vuelve a intentarlo.',
      en: 'Could not connect to the service. Check the connection and try again.',
    },
    retryLoad: { es: 'Volver a cargar', en: 'Load again' },
    forbiddenTitle: { es: 'Acceso no autorizado', en: 'Access not authorized' },
    forbiddenBody: {
      es: 'Tu cuenta no tiene acceso a este proyecto o a esta acción. Comprueba la cuenta o pide acceso a un administrador del espacio.',
      en: 'Your account does not have access to this project or action. Check the account or ask a workspace administrator for access.',
    },
    missingProjectTitle: { es: 'Proyecto no disponible', en: 'Project unavailable' },
    missingProjectBody: {
      es: 'El proyecto no existe, fue archivado o ya no está disponible para esta cuenta. Vuelve a la lista de proyectos.',
      en: 'The project does not exist, was archived, or is no longer available to this account. Return to the project list.',
    },
    missingTaskTitle: { es: 'Tarea no disponible', en: 'Task unavailable' },
    missingTaskBody: {
      es: 'La tarea no existe, está archivada o ya no está disponible para esta cuenta. Vuelve al proyecto para revisar las tareas activas o archivadas.',
      en: 'The task does not exist, is archived, or is no longer available to this account. Return to the project to review active or archived tasks.',
    },
    emptyWorkspaceTitle: { es: 'Primero necesitas un espacio', en: 'You need a workspace first' },
    emptyWorkspaceBody: {
      es: 'Los proyectos viven dentro de un espacio de trabajo. Crea o elige un espacio y vuelve a esta página.',
      en: 'Projects live inside a workspace. Create or choose a workspace, then return to this page.',
    },
    goWorkspaces: { es: 'Abrir espacios', en: 'Open workspaces' },
    emptyProjectsTitle: { es: 'Todavía no hay proyectos', en: 'No projects yet' },
    emptyProjectsBody: {
      es: 'Crea el primer proyecto visible del espacio. Después podrás capturar tareas con solo un título y el proyecto actual.',
      en: 'Create the workspace’s first visible project. Then capture tasks with only a title and the current project.',
    },
    emptyProjectsViewerBody: {
      es: 'El espacio todavía no tiene proyectos visibles. Tu rol actual es de solo lectura; pide a un administrador que cree el primero.',
      en: 'The workspace has no visible projects yet. Your current role is read-only; ask an administrator to create the first one.',
    },
    emptyTasksTitle: {
      es: 'Este proyecto aún no tiene tareas',
      en: 'This project has no tasks yet',
    },
    emptyTasksBody: {
      es: 'Captura la primera tarea con un título. Puedes completar el resto de propiedades después.',
      en: 'Capture the first task with a title. You can complete the other properties later.',
    },
    emptyArchivedTasksTitle: { es: 'No hay tareas archivadas', en: 'No archived tasks' },
    emptyArchivedTasksBody: {
      es: 'Las tareas archivadas conservan su enlace y sus datos. Restaura una cuando vuelvas a necesitarla.',
      en: 'Archived tasks keep their link and data. Restore one when you need it again.',
    },
    emptyArchivedProjectsTitle: { es: 'No hay proyectos archivados', en: 'No archived projects' },
    emptyArchivedProjectsBody: {
      es: 'Los proyectos archivados siguen disponibles para revisarlos o restaurarlos. Sus tareas no se pueden editar mientras el proyecto esté archivado.',
      en: 'Archived projects remain available to review or restore. Their tasks cannot be edited while the project is archived.',
    },
    noAccessTitle: { es: 'Sin acceso a este espacio', en: 'No access to this workspace' },
    noAccessBody: {
      es: 'Cambia de espacio o comprueba la cuenta. La selección guardada no concede permisos; el servidor decide el acceso actual.',
      en: 'Switch workspace or check the account. The saved selection does not grant permissions; the server decides current access.',
    },
  },
  taskView: {
    barLabel: { es: 'Vistas y filtros de tareas', en: 'Task views and filters' },
    viewLabel: { es: 'Vista de tareas', en: 'Task view' },
    list: { es: 'Lista', en: 'List' },
    board: { es: 'Tablero', en: 'Board' },
    filters: { es: 'Filtros', en: 'Filters' },
    filterPanel: { es: 'Filtros de tareas', en: 'Task filters' },
    filtersCount: {
      es: (count: number) => (count === 1 ? '1 filtro' : `${count} filtros`),
      en: (count: number) => (count === 1 ? '1 filter' : `${count} filters`),
    },
    clearFilters: { es: 'Limpiar filtros', en: 'Clear filters' },
    status: { es: 'Estado', en: 'Status' },
    assignee: { es: 'Responsable', en: 'Assignee' },
    priority: { es: 'Prioridad', en: 'Priority' },
    all: { es: 'Todos', en: 'All' },
    unassigned: { es: 'Sin asignar', en: 'Unassigned' },
    assigneeLoading: { es: 'Cargando responsable…', en: 'Loading assignee…' },
    assigneeUnavailable: {
      es: 'Responsable seleccionado (no disponible)',
      en: 'Selected assignee (unavailable)',
    },
    assigneeSelected: { es: 'Responsable seleccionado', en: 'Selected assignee' },
    peopleLoading: { es: 'Cargando personas del proyecto…', en: 'Loading project people…' },
    peopleError: {
      es: 'No se pudieron cargar todas las personas.',
      en: 'Not all people could be loaded.',
    },
    retryPeople: { es: 'Reintentar personas', en: 'Retry people' },
    loadMorePeople: { es: 'Cargar más personas', en: 'Load more people' },
    countLoading: { es: 'Cargando tareas…', en: 'Loading tasks…' },
    countTotal: {
      es: (count: number) => (count === 1 ? '1 tarea' : `${count} tareas`),
      en: (count: number) => (count === 1 ? '1 task' : `${count} tasks`),
    },
    countPartial: {
      es: 'Conteo parcial: actualiza las columnas que fallaron',
      en: 'Partial count: refresh the failed columns',
    },
    countChanged: {
      es: 'Conteo desactualizado: actualiza antes de mover',
      en: 'Count is out of date: refresh before moving',
    },
    countUnavailable: { es: 'Conteo no disponible', en: 'Count unavailable' },
    listChangedTitle: { es: 'La lista cambió', en: 'The list changed' },
    listChangedBody: {
      es: 'La lista tiene una versión distinta. Actualiza antes de mover o continuar.',
      en: 'The list has a different revision. Refresh before moving or continuing.',
    },
    showing: {
      es: (loaded: number, total: number) => `Mostrando ${loaded} de ${total}`,
      en: (loaded: number, total: number) => `Showing ${loaded} of ${total}`,
    },
    noResultsTitle: {
      es: 'Ninguna tarea coincide con los filtros',
      en: 'No tasks match these filters',
    },
    noResultsBody: {
      es: 'Limpia los filtros o crea una tarea en este proyecto.',
      en: 'Clear the filters or create a task in this project.',
    },
    archiveShort: { es: 'Archivadas', en: 'Archived' },
    activeShort: { es: 'Activas', en: 'Active' },
  },
  discovery: {
    navLabel: { es: 'Mi trabajo', en: 'My work' },
    myTasks: { es: 'Mis tareas', en: 'My tasks' },
    search: { es: 'Buscar tareas', en: 'Search tasks' },
    myTasksLede: {
      es: 'Tareas asignadas a ti en los proyectos visibles del espacio. La asignación actual la resuelve el servidor y es independiente de quién creó la tarea.',
      en: 'Tasks assigned to you in the workspace’s visible projects. The server resolves the current assignment, independently of who created the task.',
    },
    searchLede: {
      es: 'Busca en todos los proyectos visibles del espacio por ID, clave y número, o por título. Los resultados y sus metadatos respetan el acceso actual.',
      en: 'Search every visible project in the workspace by ID, project key and number, or title. Results and metadata respect current access.',
    },
    scopeLabel: { es: 'Ámbito de las tareas', en: 'Task scope' },
    barLabel: { es: 'Mis tareas y búsqueda', en: 'My tasks and search' },
    myTasksMeta: { es: 'Asignadas a tu cuenta actual', en: 'Assigned to your current account' },
    searchMeta: { es: 'Todos los proyectos visibles', en: 'All visible projects' },
    searchLabel: { es: 'Buscar por ID o título', en: 'Search by ID or title' },
    searchPlaceholder: { es: 'ID, clave y número, o título', en: 'ID, key and number, or title' },
    searchHint: {
      es: 'Un ID exacto, una clave con número o un fragmento literal del título. No distingue mayúsculas; máximo 100 caracteres.',
      en: 'An exact ID, a project key with number, or a literal title fragment. Case-insensitive; 100 characters maximum.',
    },
    searchSubmit: { es: 'Buscar', en: 'Search' },
    clearSearch: { es: 'Limpiar búsqueda', en: 'Clear search' },
    filters: { es: 'Filtros', en: 'Filters' },
    resultsHeading: { es: 'Resultados de tareas', en: 'Task results' },
    filterPanel: { es: 'Filtros de Mis tareas y búsqueda', en: 'My tasks and search filters' },
    filterCount: {
      es: (count: number) => (count === 1 ? '1 filtro' : `${count} filtros`),
      en: (count: number) => (count === 1 ? '1 filter' : `${count} filters`),
    },
    clearFilters: { es: 'Limpiar filtros', en: 'Clear filters' },
    projectFilter: { es: 'Proyecto', en: 'Project' },
    allProjects: { es: 'Todos los proyectos', en: 'All projects' },
    selectedProject: { es: 'Proyecto seleccionado', en: 'Selected project' },
    selectedAssignee: { es: 'Responsable seleccionado', en: 'Selected assignee' },
    assigneeFromLink: {
      es: 'Este enlace ya incluye un responsable. Puedes conservarlo o quitar el filtro; para elegir otra persona, abre un proyecto.',
      en: 'This link already includes an assignee. Keep or clear the filter; open a project to choose another person.',
    },
    archiveShort: { es: 'Archivadas', en: 'Archived' },
    activeShort: { es: 'Activas', en: 'Active' },
    count: {
      es: (count: number) => (count === 1 ? '1 tarea' : `${count} tareas`),
      en: (count: number) => (count === 1 ? '1 task' : `${count} tasks`),
    },
    showing: {
      es: (loaded: number, total: number) => `Mostrando ${loaded} de ${total}`,
      en: (loaded: number, total: number) => `Showing ${loaded} of ${total}`,
    },
    loading: { es: 'Cargando tareas del espacio…', en: 'Loading workspace tasks…' },
    updating: { es: 'Actualizando resultados…', en: 'Updating results…' },
    emptyMineTitle: { es: 'No tienes tareas asignadas', en: 'No tasks assigned to you' },
    emptyMineBody: {
      es: 'Ninguna tarea de los proyectos visibles está asignada a ti ahora mismo. Abre un proyecto para capturar trabajo o busca en todo el espacio.',
      en: 'No task in the visible projects is currently assigned to you. Open a project to capture work or search the whole workspace.',
    },
    emptySearchTitle: { es: 'Busca en el espacio', en: 'Search the workspace' },
    emptySearchBody: {
      es: 'Escribe un ID, una clave con número o parte de un título para encontrar tareas visibles.',
      en: 'Enter an ID, a project key with number, or part of a title to find visible tasks.',
    },
    noResultsTitle: { es: 'Ninguna tarea coincide', en: 'No tasks match' },
    noResultsBody: {
      es: 'Ajusta la búsqueda, el proyecto o los filtros. Los resultados solo incluyen proyectos visibles para tu cuenta.',
      en: 'Adjust the search, project, or filters. Results only include projects visible to your account.',
    },
    emptyArchivedTitle: { es: 'No hay tareas archivadas', en: 'No archived tasks' },
    emptyArchivedBody: {
      es: 'La vista de archivadas incluye tareas o proyectos archivados. No hay resultados para el ámbito actual.',
      en: 'The archived view includes archived tasks or projects. There are no results for the current scope.',
    },
    errorTitle: { es: 'No se pudieron cargar los resultados', en: 'Results could not be loaded' },
    errorBody: {
      es: 'No se pudo conectar con el servicio. Los resultados ya cargados siguen visibles y puedes reintentar.',
      en: 'Could not connect to the service. Results already loaded remain visible and you can retry.',
    },
    retry: { es: 'Reintentar resultados', en: 'Retry results' },
    changedTitle: { es: 'Los resultados cambiaron', en: 'The results changed' },
    changedBody: {
      es: 'La búsqueda tiene otra revisión. Actualiza antes de cargar más resultados.',
      en: 'The search has a different revision. Refresh before loading more results.',
    },
    contextLimit: {
      es: 'Se alcanzó el límite de 1.000 resultados cargados. Acota la búsqueda o actualiza para empezar de nuevo.',
      en: 'The 1,000 loaded-result limit was reached. Narrow the search or refresh to start again.',
    },
    loadMore: { es: 'Cargar más resultados', en: 'Load more results' },
    createDisclosure: {
      es: 'Elegir proyecto para crear una tarea',
      en: 'Choose a project to create a task',
    },
    createBody: {
      es: 'La captura rápida necesita un proyecto visible con permiso de edición. Se abrirá la captura de ese proyecto y la tarea no se asignará automáticamente.',
      en: 'Quick capture needs a visible project you can edit. It opens that project’s capture, and the task is not assigned automatically.',
    },
    createProjectLabel: { es: 'Proyecto para la nueva tarea', en: 'Project for the new task' },
    createOpen: { es: 'Abrir captura', en: 'Open quick capture' },
    createNoProjects: {
      es: 'No hay proyectos editables visibles. Crea o abre uno desde la barra lateral.',
      en: 'There are no visible editable projects. Create or open one from the sidebar.',
    },
    backToMine: { es: 'Volver a Mis tareas', en: 'Back to My tasks' },
    backToSearch: { es: 'Volver a los resultados', en: 'Back to the search results' },
  },
  live: {
    connected: { es: 'Actualizaciones en vivo conectadas.', en: 'Live updates connected.' },
    connectedPending: {
      es: 'Actualizaciones en vivo conectadas · hay cambios pendientes de actualizar.',
      en: 'Live updates connected · changes are pending refresh.',
    },
    connecting: {
      es: 'Conectando con las actualizaciones en vivo…',
      en: 'Connecting to live updates…',
    },
    reconnecting: {
      es: 'Las actualizaciones en vivo se interrumpieron. Reconectando…',
      en: 'Live updates were interrupted. Reconnecting…',
    },
    offline: {
      es: 'Las actualizaciones en vivo están desconectadas. La página puede estar desactualizada.',
      en: 'Live updates are offline. The page may be out of date.',
    },
    stale: {
      es: 'Hay cambios más recientes. Actualiza para ver los datos autorizados más recientes.',
      en: 'Newer changes are available. Refresh to see the latest authorized data.',
    },
    deferred: {
      es: 'Hay cambios pendientes. La actualización está en pausa mientras terminas un borrador o revisas un conflicto.',
      en: 'Changes are pending. Refresh is paused while you finish a draft or review a conflict.',
    },
  },
  workspaceGuard: {
    title: {
      es: 'Cambiar de espacio con trabajo pendiente',
      en: 'Switch workspace with pending work',
    },
    body: {
      es: (target: string) =>
        `El borrador, guardado o recuperación actual pertenece a este espacio. Si cambias a ${target}, se descartará ese estado local no guardado; no se deshace un guardado que el servidor ya haya aceptado. Los permisos actuales se siguen aplicando en el servidor.`,
      en: (target: string) =>
        `The current draft, pending save, or recovery belongs to this workspace. Switching to ${target} discards that unsaved local state; it does not undo a save the server already accepted. Current permissions still apply on the server.`,
    },
    targetFallback: { es: 'el otro espacio', en: 'the other workspace' },
    pending: {
      es: 'Hay un guardado en curso. Espera a que termine antes de descartar y cambiar.',
      en: 'A save is in progress. Wait for it to finish before discarding and switching.',
    },
    stay: { es: 'Seguir en este espacio', en: 'Stay in this workspace' },
    discard: { es: 'Descartar y cambiar', en: 'Discard and switch' },
  },
  board: {
    label: { es: 'Tablero de tareas por estado', en: 'Task board by status' },
    columnSelector: { es: 'Columna visible', en: 'Visible column' },
    changedTitle: { es: 'El tablero cambió', en: 'The board changed' },
    changedBody: {
      es: 'Las columnas tienen versiones distintas. Actualiza antes de mover o crear tareas.',
      en: 'Columns have different revisions. Refresh before moving or creating tasks.',
    },
    horizontalHint: {
      es: 'Si no ves todos los estados, desplázate horizontalmente dentro del tablero o enfócalo y usa las flechas.',
      en: 'If you do not see every status, scroll horizontally inside the board or focus it and use the arrow keys.',
    },
    scrollLabel: {
      es: 'Tablero de tareas con desplazamiento horizontal',
      en: 'Task board with horizontal scrolling',
    },
    countUnavailable: { es: 'No disponible', en: 'Unavailable' },
    addTaskTo: {
      es: (status: string) => `Añadir tarea a ${status}`,
      en: (status: string) => `Add task to ${status}`,
    },
    columnChangedBody: {
      es: 'Esta columna cambió. Actualiza el tablero antes de continuar.',
      en: 'This column changed. Refresh the board before continuing.',
    },
    columnErrorBody: {
      es: 'No se pudo cargar esta columna. Lo ya cargado sigue disponible.',
      en: 'This column could not be loaded. What was already loaded remains available.',
    },
    captureLabel: {
      es: (status: string) => `Título de la nueva tarea en ${status}`,
      en: (status: string) => `New task title in ${status}`,
    },
    capturePlaceholder: { es: 'Título de la tarea', en: 'Task title' },
    columnLoading: {
      es: (status: string) => `Cargando ${status}…`,
      en: (status: string) => `Loading ${status}…`,
    },
    emptyFiltered: {
      es: 'Ninguna tarea coincide con los filtros.',
      en: 'No tasks match the filters.',
    },
    emptyColumn: {
      es: (status: string) => `No hay tareas en ${status}.`,
      en: (status: string) => `No tasks in ${status}.`,
    },
    addTask: { es: 'Añadir tarea', en: 'Add task' },
    cardsLabel: {
      es: (status: string) => `Tareas en ${status}`,
      en: (status: string) => `Tasks in ${status}`,
    },
    showing: {
      es: (loaded: number, count: number) => `Mostrando ${loaded} de ${count}`,
      en: (loaded: number, count: number) => `Showing ${loaded} of ${count}`,
    },
    loadMore: { es: 'Cargar más de esta columna', en: 'Load more in this column' },
  },
  move: {
    statusLabel: {
      es: (key: string) => `Mover ${key} a estado`,
      en: (key: string) => `Move ${key} to status`,
    },
    menuLabel: {
      es: (key: string) => `Mover ${key} antes de otra tarea o al final de la columna`,
      en: (key: string) => `Move ${key} before another task or to the end of the column`,
    },
    menu: { es: 'Mover', en: 'Move' },
    beforeTask: {
      es: (key: string, title: string) => `Antes de ${key} · ${title}`,
      en: (key: string, title: string) => `Before ${key} · ${title}`,
    },
    endOfColumn: { es: 'Al final de la columna completa', en: 'End of the full column' },
    pendingShort: { es: 'Moviendo…', en: 'Moving…' },
    pendingTitle: { es: 'Moviendo la tarea…', en: 'Moving the task…' },
    successTitle: { es: 'Tarea movida.', en: 'Task moved.' },
    successBody: {
      es: (status: string) => `Ahora está en ${status}.`,
      en: (status: string) => `It is now in ${status}.`,
    },
    conflictTitle: { es: 'El destino cambió', en: 'The destination changed' },
    conflictBody: {
      es: 'El tablero o la lista cambiaron mientras movías la tarea. Descarta este movimiento, actualiza y elige un destino nuevo. No se reaplicará el destino anterior.',
      en: 'The board or list changed while you were moving the task. Discard this move, refresh, and choose a fresh destination. The former destination is not replayed.',
    },
    invalidTitle: { es: 'Destino no válido', en: 'Invalid destination' },
    invalidBody: {
      es: 'La tarea de referencia ya no sirve como destino. Descarta este movimiento, actualiza y elige otro destino.',
      en: 'The reference task no longer works as a destination. Discard this move, refresh, and choose another destination.',
    },
    unknownTitle: {
      es: 'No se pudo confirmar el movimiento',
      en: 'The move could not be confirmed',
    },
    unknownBody: {
      es: 'La conexión se interrumpió. Reintenta con la misma clave para no duplicar el movimiento o descártalo.',
      en: 'The connection was interrupted. Retry with the same key so the move is not duplicated, or discard it.',
    },
    errorTitle: { es: 'No se pudo mover la tarea', en: 'The task could not be moved' },
    errorBody: {
      es: 'La tarea conserva su posición anterior. Revisa la conexión o actualiza antes de intentarlo de nuevo.',
      en: 'The task keeps its previous position. Check the connection or refresh before trying again.',
    },
    forbiddenTitle: { es: 'No puedes mover esta tarea', en: 'You cannot move this task' },
    forbiddenBody: {
      es: 'Tu acceso actual o el estado del proyecto ya no permite moverla. Actualiza para revisar el estado actual.',
      en: 'Your current access or project state no longer permits moving it. Refresh to review the current state.',
    },
    draftTitle: { es: 'Movimiento preparado', en: 'Move ready' },
    draftBody: {
      es: 'Hay un movimiento sin enviar. Reanúdalo o descártalo.',
      en: 'A move has not been sent. Resume or discard it.',
    },
    blockedTitle: { es: 'No se puede mover ahora', en: 'Cannot move right now' },
    blockedReasons: {
      pending: {
        es: 'Hay otra operación en curso. Espera a que termine.',
        en: 'Another operation is in progress. Wait for it to finish.',
      },
      recovery: {
        es: 'Un movimiento anterior sigue pendiente. Reinténtalo o descártalo.',
        en: 'A previous move is still unresolved. Retry or discard it.',
      },
      draft: {
        es: 'Hay un borrador sin resolver. Termínalo o descártalo antes de mover.',
        en: 'An unresolved draft exists. Finish or discard it before moving.',
      },
      changed: {
        es: 'Las columnas cambiaron. Actualiza antes de mover.',
        en: 'The columns changed. Refresh before moving.',
      },
      unavailable: {
        es: 'El destino no está disponible. Actualiza o carga esa columna.',
        en: 'The destination is unavailable. Refresh or load that column.',
      },
      forbidden: {
        es: 'No tienes permiso para mover esta tarea.',
        en: 'You do not have permission to move this task.',
      },
      'invalid-destination': {
        es: 'El destino ya no es válido. Elige otro.',
        en: 'The destination is no longer valid. Choose another.',
      },
      'different-detail': {
        es: 'Cierra la tarea abierta antes de mover otra.',
        en: 'Close the open task before moving another one.',
      },
    },
    selectedTask: { es: 'Tarea seleccionada', en: 'Selected task' },
    requestedTarget: { es: 'Destino solicitado', en: 'Requested destination' },
    currentTarget: { es: 'Tarea actual', en: 'Current task' },
    placementEnd: { es: 'al final de la columna completa', en: 'at the end of the full column' },
    placementBefore: {
      es: 'antes de la tarea elegida anteriormente',
      en: 'before the previously selected task',
    },
    discard: { es: 'Descartar movimiento', en: 'Discard move' },
    chooseDestination: { es: 'Elegir otro destino', en: 'Choose another destination' },
    closeCurrentTask: { es: 'Cerrar tarea actual', en: 'Close current task' },
    returnToMove: { es: 'Volver al movimiento pendiente', en: 'Return to pending move' },
    target: { es: 'Destino', en: 'Destination' },
    currentStatus: { es: 'Estado actual', en: 'Current status' },
  },
  project: {
    navLabel: { es: 'Proyectos del espacio', en: 'Workspace projects' },
    allProjects: { es: 'Todos los proyectos', en: 'All projects' },
    archivedProjects: { es: 'Proyectos archivados', en: 'Archived projects' },
    activeProjects: { es: 'Proyectos activos', en: 'Active projects' },
    createTitle: { es: 'Crear un proyecto', en: 'Create a project' },
    createBody: {
      es: 'Un proyecto reúne las tareas de un mismo objetivo. La clave aparece en cada tarea y no cambia después de crear el proyecto.',
      en: 'A project groups tasks for one objective. The key appears on every task and does not change after the project is created.',
    },
    createDisclosure: { es: 'Crear proyecto', en: 'Create project' },
    nameLabel: { es: 'Nombre del proyecto', en: 'Project name' },
    nameHint: { es: 'Entre 1 y 200 caracteres.', en: 'Between 1 and 200 characters.' },
    nameRequired: { es: 'Escribe un nombre para el proyecto.', en: 'Enter a project name.' },
    keyLabel: { es: 'Clave', en: 'Key' },
    keyHint: {
      es: 'De 2 a 10 letras mayúsculas o números, empieza por una letra. Por ejemplo, RIE.',
      en: 'Two to ten uppercase letters or numbers, starting with a letter. For example, RIE.',
    },
    keyImmutableHint: {
      es: 'La clave identifica las tareas del proyecto y no se puede cambiar después de crearlo.',
      en: 'The key identifies the project’s tasks and cannot be changed after creation.',
    },
    keyRequired: {
      es: 'Escribe una clave válida para el proyecto.',
      en: 'Enter a valid project key.',
    },
    descriptionLabel: { es: 'Descripción', en: 'Description' },
    descriptionHint: {
      es: 'Opcional. Resume el objetivo del proyecto.',
      en: 'Optional. Summarize the project objective.',
    },
    visibilityLabel: { es: 'Visibilidad', en: 'Visibility' },
    visibilityWorkspace: { es: 'Visible en el espacio', en: 'Visible in the workspace' },
    visibilityPrivate: { es: 'Privado', en: 'Private' },
    visibilityWorkspaceHint: {
      es: 'Todos los miembros activos del espacio pueden verlo y trabajar según su rol.',
      en: 'All active workspace members can see it and work according to their role.',
    },
    visibilityPrivateHint: {
      es: 'Solo los propietarios y administradores humanos del espacio y las personas o agentes con acceso explícito pueden verlo.',
      en: 'Only human workspace owners and administrators, plus people or Agents with explicit access, can see it.',
    },
    visibilityUnavailableHint: {
      es: 'Solo un propietario o administrador humano puede crear proyectos privados desde la web.',
      en: 'Only a human owner or administrator can create private projects from the web.',
    },
    visibilityReadOnlyHint: {
      es: 'Solo un propietario o administrador humano puede cambiar la visibilidad.',
      en: 'Only a human owner or administrator can change visibility.',
    },
    visibilityArchivedHint: {
      es: 'La visibilidad está congelada mientras el proyecto está archivado. Restáuralo para cambiarla.',
      en: 'Visibility is frozen while the project is archived. Restore it to change visibility.',
    },
    visibilityManageHint: {
      es: 'La visibilidad se cambia desde Acceso del proyecto.',
      en: 'Visibility is changed from Project access.',
    },
    visibilityAutoAccess: {
      es: 'Acceso automático de administración',
      en: 'Automatic administrator access',
    },
    visibilityGranted: {
      es: 'Acceso concedido',
      en: 'Access granted',
    },
    options: { es: 'Opciones', en: 'Options' },
    optionsMenu: { es: 'Acciones del proyecto', en: 'Project actions' },
    create: { es: 'Crear proyecto', en: 'Create project' },
    creating: { es: 'Creando proyecto…', en: 'Creating project…' },
    createFirst: { es: 'Crear el primer proyecto', en: 'Create the first project' },
    settingsTitle: { es: 'Ajustes del proyecto', en: 'Project settings' },
    settingsBody: {
      es: 'Cambia el nombre o la descripción. La clave y la visibilidad del espacio se conservan.',
      en: 'Change the name or description. The key and workspace visibility are preserved.',
    },
    saveSettings: { es: 'Guardar cambios', en: 'Save changes' },
    settingsSaved: { es: 'Proyecto actualizado.', en: 'Project updated.' },
    archiveTitle: { es: 'Archivar proyecto', en: 'Archive project' },
    archiveBody: {
      es: 'Archivar retira el proyecto de las vistas activas sin perder enlaces ni datos. Las tareas quedan en solo lectura hasta restaurar el proyecto.',
      en: 'Archiving removes the project from active views without losing links or data. Tasks stay read-only until the project is restored.',
    },
    archive: { es: 'Archivar proyecto', en: 'Archive project' },
    archiving: { es: 'Archivando…', en: 'Archiving…' },
    restore: { es: 'Restaurar proyecto', en: 'Restore project' },
    restoring: { es: 'Restaurando…', en: 'Restoring…' },
    archivedBadge: { es: 'Archivado', en: 'Archived' },
    activeBadge: { es: 'Activo', en: 'Active' },
    archivedNotice: {
      es: 'Este proyecto está archivado. Restáuralo para editar sus tareas.',
      en: 'This project is archived. Restore it to edit its tasks.',
    },
    archiveConfirmTitle: { es: '¿Archivar este proyecto?', en: 'Archive this project?' },
    archiveConsequence: {
      es: 'Dejará de aparecer entre los proyectos activos. Podrás restaurarlo desde Proyectos archivados.',
      en: 'It will no longer appear among active projects. You can restore it from Archived projects.',
    },
    restoreConsequence: {
      es: 'El proyecto volverá a las vistas activas. Las tareas que archivaste por separado seguirán archivadas.',
      en: 'The project will return to active views. Tasks you archived separately will remain archived.',
    },
    taskCount: {
      es: (count: number) => (count === 1 ? '1 tarea' : `${count} tareas`),
      en: (count: number) => (count === 1 ? '1 task' : `${count} tasks`),
    },
    archivedTaskCount: {
      es: (count: number) => (count === 1 ? '1 tarea archivada' : `${count} tareas archivadas`),
      en: (count: number) => (count === 1 ? '1 archived task' : `${count} archived tasks`),
    },
    open: { es: 'Abrir proyecto', en: 'Open project' },
    viewActive: { es: 'Ver proyectos activos', en: 'View active projects' },
    viewArchived: { es: 'Ver proyectos archivados', en: 'View archived projects' },
    activeHeading: { es: 'Proyectos activos', en: 'Active projects' },
    archivedHeading: { es: 'Proyectos archivados', en: 'Archived projects' },
    listLabel: { es: 'Proyectos del espacio', en: 'Workspace projects' },
    newProject: { es: 'Nuevo proyecto', en: 'New project' },
  },
  task: {
    listLabel: { es: 'Lista de tareas del proyecto', en: 'Project task list' },
    captureLabel: { es: 'Título de la nueva tarea', en: 'New task title' },
    capturePlaceholder: { es: '¿Qué hay que hacer?', en: 'What needs to be done?' },
    captureHint: {
      es: 'Solo el título es obligatorio. La tarea se añade al proyecto actual y queda sin asignar.',
      en: 'Only the title is required. The task is added to the current project and remains unassigned.',
    },
    captureSubmit: { es: 'Crear tarea', en: 'Create task' },
    capturing: { es: 'Creando tarea…', en: 'Creating task…' },
    createTitle: { es: 'Nueva tarea', en: 'New task' },
    editTitle: { es: 'Editar tarea', en: 'Edit task' },
    titleLabel: { es: 'Título', en: 'Title' },
    titleRequired: { es: 'Escribe un título para la tarea.', en: 'Enter a task title.' },
    titleHint: { es: 'Entre 1 y 300 caracteres.', en: 'Between 1 and 300 characters.' },
    descriptionLabel: { es: 'Descripción', en: 'Description' },
    descriptionHint: {
      es: 'Opcional. Se conserva el texto tal como lo escribes.',
      en: 'Optional. Text is kept as you write it.',
    },
    descriptionPlaceholder: {
      es: 'Añade contexto, criterios o enlaces.',
      en: 'Add context, acceptance criteria, or links.',
    },
    statusLabel: { es: 'Estado', en: 'Status' },
    priorityLabel: { es: 'Prioridad', en: 'Priority' },
    typeLabel: { es: 'Tipo', en: 'Type' },
    assigneeLabel: { es: 'Responsable', en: 'Assignee' },
    assigneeHint: {
      es: 'Puedes asignar a una persona o a un agente con acceso al proyecto. Crear una tarea no la asigna automáticamente.',
      en: 'You can assign a person or an agent with project access. Creating a task does not assign it automatically.',
    },
    unassigned: { es: 'Sin asignar', en: 'Unassigned' },
    inactiveAssignee: { es: 'Responsable anterior', en: 'Previous assignee' },
    inactiveAssigneeHint: {
      es: 'Esta persona o agente ya no está activo en el proyecto. Se conserva el responsable histórico; elige otro explícitamente si hace falta.',
      en: 'This person or agent is no longer active in the project. The historical assignee is preserved; choose another explicitly if needed.',
    },
    dueDateLabel: { es: 'Fecha límite', en: 'Due date' },
    dueDateHint: { es: 'Solo fecha, sin hora.', en: 'Date only, without a time.' },
    noDueDate: { es: 'Sin fecha', en: 'No due date' },
    properties: { es: 'Propiedades', en: 'Properties' },
    details: { es: 'Detalles', en: 'Details' },
    moreDetails: { es: 'Mostrar más campos', en: 'Show more fields' },
    fewerDetails: { es: 'Mostrar menos campos', en: 'Show fewer fields' },
    creatorLabel: { es: 'Creado por', en: 'Created by' },
    provenanceLabel: { es: 'Procedencia', en: 'Provenance' },
    throughWeb: { es: 'desde la web', en: 'from the web' },
    throughClient: { es: 'mediante', en: 'through' },
    autonomousAgent: { es: 'Agente autónomo', en: 'Autonomous agent' },
    agentBadge: { es: 'Agente', en: 'Agent' },
    systemBadge: { es: 'Sistema', en: 'System' },
    creatorHint: {
      es: 'El creador y la procedencia no se pueden editar. El responsable es independiente del creador.',
      en: 'The creator and provenance cannot be edited. The assignee is independent from the creator.',
    },
    save: { es: 'Guardar tarea', en: 'Save task' },
    saveChanges: { es: 'Guardar cambios', en: 'Save changes' },
    saved: { es: 'Tarea guardada.', en: 'Task saved.' },
    created: { es: 'Tarea creada.', en: 'Task created.' },
    statusChanged: { es: 'Estado actualizado.', en: 'Status updated.' },
    priorityChanged: { es: 'Prioridad actualizada.', en: 'Priority updated.' },
    assigneeChanged: { es: 'Responsable actualizado.', en: 'Assignee updated.' },
    dueChanged: { es: 'Fecha actualizada.', en: 'Due date updated.' },
    archivedTaskNotice: {
      es: 'Esta tarea está archivada. Restáurala para volver a editarla.',
      en: 'This task is archived. Restore it to edit it again.',
    },
    archivedBadge: { es: 'Tarea archivada', en: 'Archived task' },
    archiveTitle: { es: 'Archivar tarea', en: 'Archive task' },
    archiveBody: {
      es: 'La tarea deja de aparecer en las vistas activas, pero conserva su enlace, su clave y sus datos.',
      en: 'The task leaves active views but keeps its link, key, and data.',
    },
    archive: { es: 'Archivar tarea', en: 'Archive task' },
    archiving: { es: 'Archivando…', en: 'Archiving…' },
    restore: { es: 'Restaurar tarea', en: 'Restore task' },
    restoring: { es: 'Restaurando…', en: 'Restoring…' },
    archiveConfirmTitle: { es: '¿Archivar esta tarea?', en: 'Archive this task?' },
    archiveConsequence: {
      es: 'Podrás restaurarla desde la vista de tareas archivadas del proyecto.',
      en: 'You can restore it from the project’s archived tasks view.',
    },
    restoreConsequence: {
      es: 'La tarea volverá a las vistas activas del proyecto.',
      en: 'The task will return to the project’s active views.',
    },
    showArchived: { es: 'Ver tareas archivadas', en: 'View archived tasks' },
    hideArchived: { es: 'Ver tareas activas', en: 'View active tasks' },
    listCount: {
      es: (count: number) => (count === 1 ? '1 tarea' : `${count} tareas`),
      en: (count: number) => (count === 1 ? '1 task' : `${count} tasks`),
    },
    openTask: { es: 'Abrir tarea', en: 'Open task' },
    closeDetail: { es: 'Cerrar detalle de la tarea', en: 'Close task detail' },
    missingTask: { es: 'La tarea ya no está disponible.', en: 'The task is no longer available.' },
    noDescription: { es: 'Sin descripción.', en: 'No description.' },
    viewActive: { es: 'Ver tareas activas', en: 'View active tasks' },
    viewArchived: { es: 'Ver tareas archivadas', en: 'View archived tasks' },
    viewerTitle: { es: 'Solo lectura', en: 'Read-only access' },
    viewerBody: {
      es: 'Tu rol actual puede consultar este proyecto, pero no editarlo.',
      en: 'Your current role can view this project but not edit it.',
    },
    archivedProjectViewerBody: {
      es: 'El proyecto está archivado. Todas las tareas son de solo lectura hasta que un administrador lo restaure.',
      en: 'The project is archived. All tasks are read-only until an administrator restores it.',
    },
  },
  collaboration: {
    label: { es: 'Colaboración', en: 'Collaboration' },
    subtasks: { es: 'Subtareas', en: 'Subtasks' },
    parentTask: { es: 'Tarea principal', en: 'Parent task' },
    partOf: { es: 'Forma parte de', en: 'Part of' },
    noParent: { es: 'Sin tarea principal', en: 'No parent task' },
    subtaskCount: {
      es: (total: number, open: number) =>
        `${total} ${total === 1 ? 'subtarea' : 'subtareas'} · ${open} abierta${open === 1 ? '' : 's'}`,
      en: (total: number, open: number) =>
        `${total} ${total === 1 ? 'subtask' : 'subtasks'} · ${open} open`,
    },
    noSubtasksTitle: { es: 'Todavía no hay subtareas', en: 'No subtasks yet' },
    noSubtasksBody: {
      es: 'Divide el trabajo en un solo nivel. Las subtareas conservan su propio estado y no se modifican al cerrar la tarea principal.',
      en: 'Break the work into one level. Subtasks keep their own status and are not changed when the parent closes.',
    },
    addChildPlaceholder: { es: 'Título de la subtarea', en: 'Subtask title' },
    addChild: { es: 'Añadir subtarea', en: 'Add subtask' },
    addingChild: { es: 'Añadiendo subtarea…', en: 'Adding subtask…' },
    childHint: {
      es: 'Solo el título es obligatorio. Se crea en este proyecto y queda sin asignar.',
      en: 'Only the title is required. It is created in this project and remains unassigned.',
    },
    linkToParent: { es: 'Vincular a una tarea principal', en: 'Link to a parent task' },
    changeParent: { es: 'Cambiar tarea principal', en: 'Change parent task' },
    unlinkParent: { es: 'Desvincular', en: 'Unlink' },
    unlinkTitle: { es: '¿Desvincular esta tarea?', en: 'Unlink this task?' },
    unlinkConsequence: {
      es: 'La tarea y sus datos se conservan. Solo deja de tener una tarea principal.',
      en: 'The task and its data are preserved. It only stops having a parent task.',
    },
    unlinkConfirm: { es: 'Desvincular tarea', en: 'Unlink task' },
    linkPickerTitle: { es: 'Elegir tarea principal', en: 'Choose a parent task' },
    linkPickerBody: {
      es: 'Solo aparecen tareas raíz del mismo proyecto a las que puedes vincular esta tarea. La relación se guarda en el servidor.',
      en: 'Only root tasks in this project that you can link are shown. The server stores the relationship.',
    },
    chooseParent: { es: 'Selecciona una tarea', en: 'Select a task' },
    linkParentAction: { es: 'Vincular', en: 'Link' },
    linking: { es: 'Vinculando…', en: 'Linking…' },
    noCandidates: { es: 'No hay tareas principales disponibles.', en: 'No eligible parent tasks.' },
    candidatesLoadMore: { es: 'Cargar más tareas', en: 'Load more tasks' },
    candidateError: {
      es: 'No se pudieron cargar las tareas disponibles.',
      en: 'Eligible tasks could not be loaded.',
    },
    candidateRetry: { es: 'Reintentar tareas', en: 'Retry tasks' },
    candidateLoading: { es: 'Cargando tareas disponibles…', en: 'Loading eligible tasks…' },
    closeCandidatePicker: {
      es: 'Cerrar selector de tarea principal',
      en: 'Close parent task picker',
    },
    childCentricHint: {
      es: 'Para vincular una tarea existente, ábrela y usa “Vincular a una tarea principal”.',
      en: 'To link an existing task, open it and use “Link to a parent task”.',
    },
    archivedChild: { es: 'Subtarea archivada', en: 'Archived subtask' },
    readOnly: {
      es: 'Puedes consultar la colaboración, pero no modificarla con tu acceso actual.',
      en: 'You can read collaboration, but not modify it with your current access.',
    },
    checklist: { es: 'Lista de comprobación', en: 'Checklist' },
    checklistProgress: {
      es: (completed: number, total: number) => `${completed} de ${total} completados`,
      en: (completed: number, total: number) => `${completed} of ${total} complete`,
    },
    checklistLabel: { es: 'Progreso de la lista de comprobación', en: 'Checklist progress' },
    checklistEmptyTitle: { es: 'Sin elementos todavía', en: 'No checklist items yet' },
    checklistEmptyBody: {
      es: 'Añade pasos pequeños y compruébalos cuando estén hechos. Completar la lista no cambia el estado de la tarea.',
      en: 'Add small steps and check them off when done. Completing the checklist does not change the task status.',
    },
    checklistPlaceholder: { es: 'Añadir un paso', en: 'Add a step' },
    checklistAdd: { es: 'Añadir paso', en: 'Add item' },
    checklistAdding: { es: 'Añadiendo…', en: 'Adding…' },
    checklistHint: {
      es: 'Texto de una línea, hasta 500 caracteres.',
      en: 'Single-line text, up to 500 characters.',
    },
    checklistEdit: { es: 'Editar elemento', en: 'Edit item' },
    checklistSave: { es: 'Guardar', en: 'Save' },
    checklistCancel: { es: 'Cancelar edición', en: 'Cancel edit' },
    checklistRemove: { es: 'Quitar elemento', en: 'Remove item' },
    checklistRemoveTitle: { es: '¿Quitar este elemento?', en: 'Remove this item?' },
    checklistRemoveConsequence: {
      es: 'Dejará de aparecer en la lista activa. No cambia el estado de la tarea.',
      en: 'It leaves the active checklist. The task status does not change.',
    },
    checklistRemoveConfirm: { es: 'Quitar', en: 'Remove' },
    checklistMoveUp: { es: 'Mover arriba', en: 'Move up' },
    checklistMoveDown: { es: 'Mover abajo', en: 'Move down' },
    checklistCompleted: { es: 'Completado', en: 'Completed' },
    checklistItemLabel: { es: 'Elemento de la lista', en: 'Checklist item' },
    comments: { es: 'Comentarios', en: 'Comments' },
    commentsHint: {
      es: 'El autor y la fecha no se pueden editar. Solo puedes editar tus propios comentarios. El texto admite Markdown.',
      en: 'Author and date cannot be edited. You can edit only your own comments. Text supports Markdown.',
    },
    commentPlaceholder: { es: 'Escribe un comentario…', en: 'Write a comment…' },
    commentAdd: { es: 'Comentar', en: 'Comment' },
    commentAdding: { es: 'Enviando…', en: 'Posting…' },
    commentLimit: { es: 'Máximo 10.000 caracteres.', en: 'Maximum 10,000 characters.' },
    commentsEmptyTitle: { es: 'Todavía no hay comentarios', en: 'No comments yet' },
    commentsEmptyBody: {
      es: 'Comparte contexto o progreso. El comentario conserva su autor y procedencia originales.',
      en: 'Share context or progress. A comment keeps its original author and provenance.',
    },
    commentsMostRecent: {
      es: 'Los comentarios nuevos o editados recientemente aparecen primero. “Cargar anteriores” muestra los comentarios anteriores.',
      en: 'New or recently edited comments appear first. “Load older” shows earlier comments.',
    },
    loadOlderComments: { es: 'Cargar comentarios anteriores', en: 'Load older comments' },
    commentsCount: {
      es: (total: number) => `${total} ${total === 1 ? 'comentario' : 'comentarios'}`,
      en: (total: number) => `${total} ${total === 1 ? 'comment' : 'comments'}`,
    },
    commentCreated: { es: 'Creado', en: 'Created' },
    commentEdited: { es: 'Editado', en: 'Edited' },
    commentEditedAt: { es: 'Editado', en: 'Edited' },
    editComment: { es: 'Editar comentario', en: 'Edit comment' },
    editCommentHint: {
      es: 'Se conserva el autor original. El cambio queda marcado como editado.',
      en: 'The original author is preserved. The change is marked as edited.',
    },
    saveComment: { es: 'Guardar comentario', en: 'Save comment' },
    cancelComment: { es: 'Cancelar comentario', en: 'Cancel comment' },
    history: { es: 'Historial', en: 'History' },
    historyHint: {
      es: 'Registro de cambios con su actor y procedencia. No es un comentario y no se puede editar.',
      en: 'Change log with actor and provenance. This is not a comment and cannot be edited.',
    },
    historyEmptyTitle: { es: 'Sin cambios registrados', en: 'No recorded changes' },
    historyEmptyBody: {
      es: 'La actividad aparecerá aquí cuando se cree o modifique la tarea.',
      en: 'Activity will appear here when the task is created or changed.',
    },
    loadOlderHistory: { es: 'Cargar actividad anterior', en: 'Load older activity' },
    historyCount: {
      es: (total: number) => `${total} ${total === 1 ? 'cambio' : 'cambios'}`,
      en: (total: number) => `${total} ${total === 1 ? 'change' : 'changes'}`,
    },
    changedFields: { es: 'Campos modificados', en: 'Changed fields' },
    noValue: { es: 'Sin valor', en: 'No value' },
    systemActor: { es: 'Sistema', en: 'System' },
    activityActions: {
      'create-task': { es: 'creó la tarea', en: 'created the task' },
      'edit-task': { es: 'editó la tarea', en: 'edited the task' },
      'archive-task': { es: 'archivó la tarea', en: 'archived the task' },
      'restore-task': { es: 'restauró la tarea', en: 'restored the task' },
      'move-task': { es: 'movió la tarea', en: 'moved the task' },
      'set-task-parent': { es: 'cambió la tarea principal', en: 'changed the parent task' },
      'add-checklist-item': { es: 'añadió un elemento a la lista', en: 'added a checklist item' },
      'edit-checklist-item': { es: 'editó un elemento de la lista', en: 'edited a checklist item' },
      'move-checklist-item': { es: 'reordenó la lista', en: 'reordered the checklist' },
      'remove-checklist-item': {
        es: 'quitó un elemento de la lista',
        en: 'removed a checklist item',
      },
      'add-comment': { es: 'añadió un comentario', en: 'added a comment' },
      'edit-comment': { es: 'editó un comentario', en: 'edited a comment' },
    } as Record<string, Bilingual>,
    activityFields: {
      title: { es: 'título', en: 'title' },
      description: { es: 'descripción', en: 'description' },
      type: { es: 'tipo', en: 'type' },
      priority: { es: 'prioridad', en: 'priority' },
      status: { es: 'estado', en: 'status' },
      assigneePrincipalId: { es: 'responsable', en: 'assignee' },
      dueDate: { es: 'fecha límite', en: 'due date' },
      rank: { es: 'orden', en: 'rank' },
      parentTaskId: { es: 'tarea principal', en: 'parent task' },
      checklist: { es: 'lista de comprobación', en: 'checklist' },
      comment: { es: 'comentario', en: 'comment' },
    } as Record<string, Bilingual>,
    sectionLoading: { es: 'Cargando…', en: 'Loading…' },
    sectionChanged: {
      es: 'Esta sección cambió. Actualiza antes de continuar.',
      en: 'This section changed. Refresh before continuing.',
    },
    sectionChangedTitle: { es: 'Sección desactualizada', en: 'Section out of date' },
    sectionErrorTitle: { es: 'No se pudo cargar', en: 'Could not load' },
    sectionErrorBody: {
      es: 'El resto del detalle sigue disponible. Puedes reintentar esta sección sin perder un borrador.',
      en: 'The rest of the detail remains available. You can retry this section without losing a draft.',
    },
    sectionRetry: { es: 'Reintentar sección', en: 'Retry section' },
    sectionRefresh: { es: 'Actualizar sección', en: 'Refresh section' },
    sectionStale: {
      es: 'Los datos visibles pueden estar desactualizados. Actualiza para editar.',
      en: 'Visible data may be out of date. Refresh to edit.',
    },
    draftTitle: { es: 'Borrador de colaboración sin guardar', en: 'Unsaved collaboration draft' },
    draftBody: {
      es: 'Se conserva en esta pestaña. Vuelve al contexto o descártalo explícitamente.',
      en: 'It is kept in this tab. Return to its context or discard it explicitly.',
    },
    draftReturn: { es: 'Volver al borrador', en: 'Return to draft' },
    draftDiscard: { es: 'Descartar borrador', en: 'Discard draft' },
    pendingTitle: { es: 'Guardando el cambio…', en: 'Saving change…' },
    saveSuccess: { es: 'Cambio guardado.', en: 'Change saved.' },
    commentSuccess: { es: 'Comentario guardado.', en: 'Comment saved.' },
    commentUpdated: { es: 'Comentario actualizado.', en: 'Comment updated.' },
    checklistSuccess: { es: 'Lista actualizada.', en: 'Checklist updated.' },
    parentSuccess: { es: 'Tarea principal actualizada.', en: 'Parent task updated.' },
    childSuccess: { es: 'Subtarea creada.', en: 'Subtask created.' },
    unknownTitle: {
      es: 'No se pudo confirmar el resultado',
      en: 'The outcome could not be confirmed',
    },
    unknownBody: {
      es: 'El cambio pudo guardarse o no. Reintenta con la misma clave o descarta el borrador; no se sobrescribe nada en silencio.',
      en: 'The change may or may not have saved. Retry with the same key or discard the draft; nothing is silently overwritten.',
    },
    retry: { es: 'Reintentar guardado', en: 'Retry save' },
    discard: { es: 'Descartar', en: 'Discard' },
    invalidTitle: { es: 'No se pudo preparar el cambio', en: 'The change could not be prepared' },
    invalidBody: {
      es: 'Hay otro borrador o el destino no es válido. Revisa la sección y vuelve a intentarlo.',
      en: 'Another draft exists or the destination is invalid. Review the section and try again.',
    },
    forbiddenTitle: {
      es: 'No puedes modificar esta colaboración',
      en: 'You cannot change this collaboration',
    },
    forbiddenBody: {
      es: 'El acceso actual es de solo lectura. El contenido existente se conserva.',
      en: 'Current access is read-only. Existing content is preserved.',
    },
    conflictTitle: { es: 'Hay una versión más reciente', en: 'A newer version exists' },
    conflictBody: {
      es: 'Revisa el contenido actual antes de decidir. No se adopta una versión nueva sin tu confirmación.',
      en: 'Review the current content before deciding. A new version is not adopted without your confirmation.',
    },
    conflictReview: { es: 'Revisar versión actual', en: 'Review current version' },
    conflictKeep: {
      es: 'Usar mi texto sobre la versión actual',
      en: 'Use my text on the current version',
    },
    conflictKeepChange: {
      es: 'Usar mi cambio sobre la versión actual',
      en: 'Use my change on the current version',
    },
    conflictDiscard: { es: 'Descartar y actualizar', en: 'Discard and refresh' },
    conflictCurrentLabel: { es: 'Versión actual', en: 'Current version' },
    conflictDraftLabel: { es: 'Tu texto', en: 'Your text' },
    conflictParentBody: {
      es: 'La tarea o el padre cambió. Descarta este intento, actualiza y elige un destino de nuevo.',
      en: 'The task or parent changed. Discard this attempt, refresh, and choose a destination again.',
    },
    conflictChildBody: {
      es: 'La tarea principal cambió antes de crear la subtarea. El borrador se conserva hasta que lo descartes; actualiza y crea una subtarea nueva con la versión actual.',
      en: 'The parent task changed before the subtask was created. The draft is kept until you discard it; refresh and create a new subtask against the current version.',
    },
    conflictChildTarget: { es: 'Subtarea pendiente', en: 'Pending subtask' },
    conflictChecklistBody: {
      es: 'La lista cambió. Revisa el texto y el estado actuales antes de volver a guardar.',
      en: 'The checklist changed. Review the current text and state before saving again.',
    },
    conflictCommentBody: {
      es: 'El comentario cambió. Revisa el texto actual antes de volver a guardar.',
      en: 'The comment changed. Review the current text before saving again.',
    },
    closeWarningTitle: {
      es: 'La tarea principal tiene subtareas abiertas',
      en: 'The parent task has open subtasks',
    },
    closeWarningBody: {
      es: (open: number, archivedOpen: number) =>
        archivedOpen > 0
          ? `Hay ${open} subtarea${open === 1 ? '' : 's'} abierta${open === 1 ? '' : 's'}, incluida${archivedOpen === 1 ? '' : 's'} ${archivedOpen} archivada${archivedOpen === 1 ? '' : 's'}. Se mantendrán abiertas y visibles; cerrar la tarea principal no las modifica.`
          : `Hay ${open} subtarea${open === 1 ? '' : 's'} abierta${open === 1 ? '' : 's'}. Se mantendrán abiertas y visibles; cerrar la tarea principal no las modifica.`,
      en: (open: number, archivedOpen: number) =>
        archivedOpen > 0
          ? `${open} ${open === 1 ? 'subtask is' : 'subtasks are'} open, including ${archivedOpen} archived. They remain open and visible; closing the parent does not change them.`
          : `${open} ${open === 1 ? 'subtask is' : 'subtasks are'} open. They remain open and visible; closing the parent does not change them.`,
    },
    closeWarningTarget: { es: 'Cerrar como', en: 'Close as' },
    closeWarningConfirm: {
      es: 'Cerrar la tarea principal',
      en: 'Close parent and keep children open',
    },
    closeWarningCancel: { es: 'Cancelar cierre', en: 'Cancel close' },
    closeWarningHint: {
      es: 'La decisión se vuelve a comprobar con la versión actual de las subtareas.',
      en: 'The decision is rechecked against the current subtask version.',
    },
    closeWarningChildrenUnchanged: {
      es: 'Las subtareas no cambian.',
      en: 'Subtasks are not changed.',
    },
    emptyValue: { es: 'Sin valor', en: 'No value' },
  },
  form: {
    projectContext: { es: 'Proyecto actual', en: 'Current project' },
    taskContext: { es: 'Tarea', en: 'Task' },
    discardTitle: { es: '¿Descartar los cambios sin guardar?', en: 'Discard unsaved changes?' },
    discardBody: {
      es: 'El borrador se eliminará de esta pestaña. Esta acción no se puede deshacer.',
      en: 'The draft will be removed from this tab. This cannot be undone.',
    },
    discard: { es: 'Descartar cambios', en: 'Discard changes' },
    unsaved: { es: 'Cambios sin guardar', en: 'Unsaved changes' },
    requiredMark: { es: 'obligatorio', en: 'required' },
    optionalMark: { es: 'opcional', en: 'optional' },
    fieldError: { es: 'Revisa este campo.', en: 'Review this field.' },
  },
  access: {
    button: { es: 'Acceso', en: 'Access' },
    title: { es: 'Acceso del proyecto', en: 'Project access' },
    eyebrow: { es: 'Proyecto privado', en: 'Private project' },
    introTitle: {
      es: 'Quién puede ver este proyecto',
      en: 'Who can see this project',
    },
    introBody: {
      es: 'Los propietarios y administradores humanos del espacio ven todo el contenido privado. Las demás personas y agentes necesitan acceso explícito.',
      en: 'Human workspace owners and administrators see all private content. Other people and Agents need explicit access.',
    },
    automaticNote: {
      es: 'Las personas y los agentes necesitan acceso explícito a un proyecto privado, salvo los propietarios y administradores humanos del espacio.',
      en: 'People and Agents need explicit access to a private project, except human workspace owners and administrators.',
    },
    workspaceNote: {
      es: 'Todo el espacio puede ver este proyecto. Los permisos explícitos se conservan por si vuelve a ser privado.',
      en: 'Everyone in the workspace can see this project. Explicit permissions are retained in case it becomes private again.',
    },
    visibilitySection: { es: 'Visibilidad', en: 'Visibility' },
    visibilityCurrent: { es: 'Visibilidad actual', en: 'Current visibility' },
    visibilityChange: { es: 'Cambiar visibilidad', en: 'Change visibility' },
    visibilityReview: { es: 'Revisar cambio', en: 'Review change' },
    visibilityFrozen: {
      es: 'Proyecto archivado: la visibilidad y las nuevas concesiones están congeladas. Puedes revocar accesos explícitos; para conceder o volver a conceder, restaura el proyecto.',
      en: 'Archived project: visibility and new grants are frozen. You can revoke explicit access; restore the project to grant or re-grant access.',
    },
    toPrivateTitle: { es: '¿Hacer privado este proyecto?', en: 'Make this project private?' },
    toPrivateConsequence: {
      es: 'Dejará de ser visible para los miembros y agentes sin acceso efectivo. Los accesos explícitos conservados se aplicarán de nuevo, y los propietarios y administradores mantendrán su acceso automático.',
      en: 'It will no longer be visible to members and Agents without effective access. Retained explicit access applies again, and owners and administrators keep automatic access.',
    },
    toWorkspaceTitle: {
      es: '¿Hacer visible este proyecto en el espacio?',
      en: 'Make this project visible in the workspace?',
    },
    toWorkspaceConsequence: {
      es: 'Todos los miembros activos del espacio podrán verlo y trabajar según su rol. Los accesos explícitos se conservan por si el proyecto vuelve a ser privado.',
      en: 'All active workspace members can see it and work according to their role. Explicit access is retained in case the project becomes private again.',
    },
    peopleSection: { es: 'Personas y agentes', en: 'People and Agents' },
    peopleCount: {
      es: (count: number) => (count === 1 ? '1 persona o agente' : `${count} personas y agentes`),
      en: (count: number) => (count === 1 ? '1 person or Agent' : `${count} people and Agents`),
    },
    loadingPeople: { es: 'Cargando personas y agentes…', en: 'Loading people and Agents…' },
    emptyPeople: {
      es: 'No hay membresías en este espacio.',
      en: 'There are no memberships in this workspace.',
    },
    loadMorePeople: { es: 'Cargar más personas', en: 'Load more people' },
    retryPeople: { es: 'Reintentar carga', en: 'Retry loading' },
    refreshPeople: { es: 'Actualizar lista', en: 'Refresh list' },
    changedTitle: { es: 'La lista de accesos cambió', en: 'The access list changed' },
    changedBody: {
      es: 'Otra operación actualizó el proyecto mientras se cargaba otra página. Actualiza la lista completa antes de conceder o revocar; no se aplicó ningún cambio.',
      en: 'Another operation updated the project while another page was loading. Refresh the complete list before granting or revoking; no change was applied.',
    },
    pageErrorBody: {
      es: 'No se pudo cargar esta lista. El contenido del proyecto sigue disponible; reintenta solo esta carga.',
      en: 'This list could not load. Project content remains available; retry only this load.',
    },
    adminAutomatic: {
      es: 'Acceso por su rol de administrador',
      en: 'Access through their administrator role',
    },
    workspaceAccess: {
      es: 'Acceso por pertenencia al espacio',
      en: 'Access through workspace membership',
    },
    grantedAccess: { es: 'Acceso concedido', en: 'Access granted' },
    noAccess: { es: 'Sin acceso', en: 'No access' },
    inactiveMember: { es: 'Miembro inactivo', en: 'Inactive member' },
    inactiveHint: {
      es: 'La membresía está inactiva. Se conserva el registro histórico; no puede recibir acceso nuevo.',
      en: 'The membership is inactive. The historical record is retained; it cannot receive new access.',
    },
    retainedActive: {
      es: 'Acceso explícito activo, conservado',
      en: 'Explicit access active, retained',
    },
    retainedRevoked: { es: 'Acceso explícito revocado', en: 'Explicit access revoked' },
    grant: { es: 'Conceder acceso', en: 'Grant access' },
    regrant: { es: 'Volver a conceder', en: 'Re-grant access' },
    revoke: { es: 'Revocar acceso', en: 'Revoke access' },
    grantActionLabel: {
      es: (name: string) => `Conceder acceso a ${name}`,
      en: (name: string) => `Grant access to ${name}`,
    },
    regrantActionLabel: {
      es: (name: string) => `Volver a conceder acceso a ${name}`,
      en: (name: string) => `Re-grant access to ${name}`,
    },
    revokeActionLabel: {
      es: (name: string) => `Revocar acceso a ${name}`,
      en: (name: string) => `Revoke access for ${name}`,
    },
    grantTitle: {
      es: (name: string) => `¿Conceder acceso a ${name}?`,
      en: (name: string) => `Grant access to ${name}?`,
    },
    regrantTitle: {
      es: (name: string) => `¿Volver a conceder acceso a ${name}?`,
      en: (name: string) => `Re-grant access to ${name}?`,
    },
    revokeTitle: {
      es: (name: string) => `¿Revocar el acceso de ${name}?`,
      en: (name: string) => `Revoke access for ${name}?`,
    },
    grantPrivate: {
      es: 'Podrá ver el contenido privado y trabajar según su rol. No se asigna ninguna tarea ni cambia la autoría histórica.',
      en: 'They will see private content and work according to their role. No task is assigned and historical authorship does not change.',
    },
    grantWorkspace: {
      es: 'El proyecto ya es visible para el espacio. Este acceso explícito se conserva por si el proyecto vuelve a ser privado.',
      en: 'The project is already visible in the workspace. This explicit access is retained in case the project becomes private again.',
    },
    grantViewer: {
      es: 'Podrá consultar el contenido; su rol de lector sigue siendo de solo lectura.',
      en: 'They can view content; their viewer role remains read-only.',
    },
    grantAgent: {
      es: 'El agente accede con su propia identidad y rol; no hereda los permisos de su custodio.',
      en: 'The Agent accesses with its own identity and role; it does not inherit its custodian’s permissions.',
    },
    grantAdmin: {
      es: 'Ya conserva el acceso automático por su rol de administrador; el acceso explícito queda retenido por si cambia de rol.',
      en: 'They already keep automatic access through their administrator role; the explicit access is retained in case their role changes.',
    },
    revokeAdmin: {
      es: 'Se eliminará su acceso explícito, pero conservará el acceso automático por su rol de administrador del espacio. No perderá el contenido por esta acción.',
      en: 'Their explicit access will be removed, but they keep automatic access through their workspace administrator role. They will not lose content from this action.',
    },
    revokeWorkspace: {
      es: 'Se eliminará el acceso explícito conservado. Como el proyecto es visible en el espacio, mantiene el acceso actual; si vuelve a ser privado, necesitará una nueva concesión.',
      en: 'The retained explicit access will be removed. Because the project is visible in the workspace, current access remains; if it becomes private again, a new grant will be needed.',
    },
    revokeInactive: {
      es: 'Se revocará el acceso explícito conservado. La membresía inactiva no tiene acceso efectivo.',
      en: 'The retained explicit access will be revoked. The inactive membership has no effective access.',
    },
    revokePrivate: {
      es: 'Dejará de ver el contenido privado y no podrá trabajar en él. La autoría y las asignaciones históricas se conservan; no se reasignan tareas.',
      en: 'They will no longer see or work on private content. Authorship and historical assignments are retained; tasks are not reassigned.',
    },
    successVisibility: {
      es: 'Visibilidad del proyecto actualizada.',
      en: 'Project visibility updated.',
    },
    successGrant: { es: 'Permiso explícito concedido.', en: 'Explicit permission granted.' },
    successRevoke: { es: 'Permiso explícito revocado.', en: 'Explicit permission revoked.' },
    successAdminRetained: {
      es: 'Su acceso automático por rol de administrador no cambia.',
      en: 'Their automatic administrator access does not change.',
    },
    successWorkspaceRetained: {
      es: 'El proyecto sigue visible en el espacio, así que mantiene el acceso actual.',
      en: 'The project remains visible in the workspace, so current access remains.',
    },
    successAdminGranted: {
      es: 'Ya tenía acceso automático; el permiso explícito queda conservado por si cambia su rol.',
      en: 'They already had automatic access; the explicit permission is retained in case their role changes.',
    },
    successWorkspaceGranted: {
      es: 'El proyecto sigue visible para el espacio; el permiso explícito se conserva por si vuelve a ser privado.',
      en: 'The project remains visible in the workspace; the explicit permission is retained in case it becomes private again.',
    },
    changingVisibility: { es: 'Actualizando la visibilidad…', en: 'Updating visibility…' },
    changingAccess: { es: 'Actualizando el acceso…', en: 'Updating access…' },
    targetVisibility: { es: 'Visibilidad', en: 'Visibility' },
    targetMember: { es: 'Persona o agente', en: 'Person or Agent' },
    selectedMember: { es: 'la persona o agente seleccionado', en: 'the selected person or Agent' },
    draftTitle: {
      es: 'Tienes un cambio de acceso sin guardar',
      en: 'You have an unsaved access change',
    },
    draftBody: {
      es: 'El cambio conserva su versión y su clave. Vuelve a Acceso para revisarlo o descártalo explícitamente.',
      en: 'The change keeps its captured version and key. Return to Access to review it, or discard it explicitly.',
    },
    draftResume: { es: 'Volver a Acceso', en: 'Return to Access' },
    conflictAccessTitle: {
      es: 'El acceso de esta persona cambió',
      en: 'This person’s access changed',
    },
    conflictAccessBody: {
      es: 'Otra operación actualizó el proyecto o el acceso de esta persona. Revisa el estado actual exacto antes de volver a guardar.',
      en: 'Another operation updated the project or this person’s access. Review the exact current state before saving again.',
    },
    conflictVisibilityCurrent: { es: 'Visibilidad actual', en: 'Current visibility' },
    conflictVisibilityDraft: { es: 'Visibilidad solicitada', en: 'Requested visibility' },
    conflictMemberCurrent: { es: 'Acceso actual', en: 'Current access' },
    conflictMemberRequested: { es: 'Acceso solicitado', en: 'Requested access' },
    conflictEffective: { es: 'Acceso efectivo', en: 'Effective access' },
    conflictExplicit: { es: 'Acceso explícito', en: 'Explicit access' },
    explicitActive: { es: 'Activo', en: 'Active' },
    explicitRevoked: { es: 'Revocado', en: 'Revoked' },
    explicitNone: { es: 'Sin acceso explícito', en: 'No explicit access' },
    finishAccessDraft: {
      es: 'Hay un cambio de acceso en revisión. Confírmalo o descártalo antes de cambiar la visibilidad.',
      en: 'An access change is under review. Confirm or discard it before changing visibility.',
    },
    reviewAccess: { es: 'Revisar acceso actual', en: 'Review current access' },
    requestGrant: { es: 'Conceder', en: 'Grant' },
    requestRevoke: { es: 'Revocar', en: 'Revoke' },
    conflictMissingTarget: {
      es: 'No se pudo revisar el acceso actual de esta persona. Vuelve a intentar la revisión antes de guardar.',
      en: 'This person’s current access could not be reviewed. Retry the review before saving.',
    },
    conflictMissingCurrent: {
      es: 'El servidor informó un conflicto, pero no devolvió el estado actual completo. Revisa el registro actual antes de volver a guardar; no se aplicó ningún cambio.',
      en: 'The server reported a conflict but did not return the complete current state. Review the current record before saving again; no change was applied.',
    },
    returnToChange: {
      es: 'Volver al cambio pendiente',
      en: 'Return to the pending change',
    },
    focusAfterClose: { es: 'Acceso del proyecto', en: 'Project access' },
  },
  roleNames: {
    owner: { es: 'Propietario', en: 'Owner' },
    admin: { es: 'Administrador', en: 'Admin' },
    member: { es: 'Miembro', en: 'Member' },
    viewer: { es: 'Lector', en: 'Viewer' },
  } as Record<string, Bilingual>,
  feedback: {
    pending: { es: 'Guardando cambios…', en: 'Saving changes…' },
    saved: { es: 'Cambios guardados.', en: 'Changes saved.' },
    invalidTitle: { es: 'Revisa los datos', en: 'Review the information' },
    invalidBody: {
      es: 'Algunos valores no son válidos. Corrige los campos indicados; el borrador se conserva.',
      en: 'Some values are not valid. Correct the indicated fields; the draft is preserved.',
    },
    savedReadUnavailable: {
      es: 'El cambio se guardó. No pudimos actualizar la vista. Vuelve a cargar para comprobar el acceso y los datos actuales; no se repetirá el cambio.',
      en: 'The change was saved. We could not refresh the view. Load again to check current access and data; this will not repeat the change.',
    },
    deniedDraftClearedBody: {
      es: 'Ya no tienes acceso. El borrador local se eliminó.',
      en: 'You no longer have access. The local draft was cleared.',
    },
    deniedDraftBody: {
      es: 'La sesión actual no puede hacer este cambio. El borrador permanece solo en la memoria de esta pestaña y sus campos están ocultos. Actualiza para comprobar el acceso; solo podrás volver al borrador con permiso actual sobre el mismo destino. También puedes descartarlo.',
      en: 'The current session cannot make this change. The draft remains only in this tab’s memory and its fields are hidden. Refresh to check access; you can return to the draft only with current permission for the same target. You can also discard it.',
    },
    forbiddenTitle: { es: 'La acción no está permitida', en: 'The action is not allowed' },
    forbiddenBody: {
      es: 'La sesión actual no puede realizar este cambio. Comprueba tu rol o pide acceso a un administrador del espacio.',
      en: 'The current session cannot make this change. Check your role or ask a workspace administrator for access.',
    },
    conflictTitle: {
      es: 'El registro cambió mientras lo editabas',
      en: 'The record changed while you were editing',
    },
    conflictBody: {
      es: 'Hay una versión más reciente y el guardado se detuvo para no sobrescribirla. Tu borrador sigue intacto. Revisa la versión actual antes de volver a guardar.',
      en: 'A newer version exists, so the save stopped rather than overwrite it. Your draft is intact. Review the current version before saving again.',
    },
    conflictCurrentLabel: { es: 'Versión actual', en: 'Current version' },
    conflictDraftLabel: { es: 'Tu borrador', en: 'Your draft' },
    conflictChangedFields: { es: 'Campos que cambiaron', en: 'Fields that changed' },
    conflictChanged: { es: 'Cambió', en: 'Changed' },
    conflictReview: { es: 'Revisar versión actual', en: 'Review current version' },
    conflictReload: { es: 'Cargar la versión actual', en: 'Load the current version' },
    conflictKeepDraft: { es: 'Conservar mi borrador', en: 'Keep my draft' },
    unknownTitle: {
      es: 'No sabemos si el cambio se guardó',
      en: 'We do not know whether the change was saved',
    },
    unknownBody: {
      es: 'La conexión se interrumpió después de enviar la operación. Reintenta para confirmar el resultado sin duplicarla, o descarta el borrador si prefieres revisar antes.',
      en: 'The connection was interrupted after the operation was sent. Retry to confirm the result without duplicating it, or discard the draft if you prefer to review first.',
    },
    retrySame: { es: 'Reintentar', en: 'Retry' },
    discard: { es: 'Descartar borrador', en: 'Discard draft' },
    networkTitle: { es: 'No se pudo conectar', en: 'Could not connect' },
    networkBody: {
      es: 'La operación no llegó a confirmarse. Comprueba la conexión y vuelve a intentarlo; el borrador se conserva.',
      en: 'The operation was not confirmed. Check the connection and try again; the draft is preserved.',
    },
    errorTitle: {
      es: 'No se pudo completar la operación',
      en: 'The operation could not be completed',
    },
    errorBody: {
      es: 'No se pudo completar la operación. El borrador se conserva; puedes reintentar o revisar los datos.',
      en: 'The operation could not be completed. The draft is preserved; you can retry or review the information.',
    },
    successCreatedProject: { es: 'Proyecto creado.', en: 'Project created.' },
    successUpdatedProject: { es: 'Proyecto actualizado.', en: 'Project updated.' },
    successArchivedProject: { es: 'Proyecto archivado.', en: 'Project archived.' },
    successRestoredProject: { es: 'Proyecto restaurado.', en: 'Project restored.' },
    successCreatedTask: { es: 'Tarea creada.', en: 'Task created.' },
    successUpdatedTask: { es: 'Tarea actualizada.', en: 'Task updated.' },
    successArchivedTask: { es: 'Tarea archivada.', en: 'Task archived.' },
    successRestoredTask: { es: 'Tarea restaurada.', en: 'Task restored.' },
    targetProject: { es: 'Proyecto', en: 'Project' },
    targetTask: { es: 'Tarea', en: 'Task' },
    sessionTitle: { es: 'La sesión necesita atención', en: 'The session needs attention' },
    sessionBody: {
      es: 'Inicia sesión de nuevo en otra pestaña y vuelve aquí. No recargues esta pestaña: el borrador y la tarea capturada solo existen en su memoria.',
      en: 'Sign in again in another tab and return here. Do not reload this tab: the draft and captured task exist only in its memory.',
    },
    draftTitle: { es: 'Tienes un borrador sin guardar', en: 'You have an unsaved draft' },
    draftBody: {
      es: 'El borrador se conserva solo en esta pestaña. Vuelve a él para seguir editando o descártalo de forma explícita.',
      en: 'The draft is kept only in this tab. Return to it to keep editing, or discard it explicitly.',
    },
    draftReturn: { es: 'Volver al borrador', en: 'Return to draft' },
    draftReview: { es: 'Revisar registro', en: 'Review record' },
    draftContextTitle: {
      es: 'Tienes un borrador en otro contexto',
      en: 'You have a draft in another context',
    },
    draftContextBody: {
      es: 'Vuelve al proyecto o tarea donde empezaste el borrador, o descártalo antes de continuar. Así evitamos aplicar datos al proyecto equivocado.',
      en: 'Return to the project or task where you started the draft, or discard it before continuing. This avoids applying data to the wrong project.',
    },
    draftContextReturn: { es: 'Volver al borrador', en: 'Return to draft' },
    draftContextDiscard: { es: 'Descartar borrador', en: 'Discard draft' },
    pendingContext: { es: 'Una operación sigue pendiente', en: 'An operation is still pending' },
    pendingContextBody: {
      es: 'Espera a que termine la operación actual antes de cambiar de proyecto o de tarea.',
      en: 'Wait for the current operation to finish before changing project or task.',
    },
    dismissed: { es: 'Aviso cerrado.', en: 'Notice dismissed.' },
    pageErrorTitle: {
      es: 'No se pudo cargar más contenido',
      en: 'More content could not be loaded',
    },
    pageErrorBody: {
      es: 'Lo que ya estaba cargado sigue disponible. Reintenta para continuar desde donde lo dejaste.',
      en: 'What was already loaded remains available. Retry to continue where you left off.',
    },
    pageErrorRetry: { es: 'Reintentar carga', en: 'Retry loading' },
    pageErrorTargets: {
      workspaces: { es: 'Espacios', en: 'Workspaces' },
      members: { es: 'Miembros', en: 'Members' },
      projects: { es: 'Proyectos', en: 'Projects' },
      tasks: { es: 'Tareas', en: 'Tasks' },
    },
  },
  statusNames: {
    backlog: { es: 'Pendiente', en: 'Backlog' },
    todo: { es: 'Por hacer', en: 'To do' },
    in_progress: { es: 'En curso', en: 'In progress' },
    done: { es: 'Hecha', en: 'Done' },
    canceled: { es: 'Cancelada', en: 'Canceled' },
    blocked: { es: 'Bloqueada', en: 'Blocked' },
  } as Record<string, Bilingual>,
  priorityNames: {
    none: { es: 'Sin prioridad', en: 'No priority' },
    low: { es: 'Baja', en: 'Low' },
    medium: { es: 'Media', en: 'Medium' },
    high: { es: 'Alta', en: 'High' },
    urgent: { es: 'Urgente', en: 'Urgent' },
  } as Record<string, Bilingual>,
  typeNames: {
    task: { es: 'Tarea', en: 'Task' },
    feature: { es: 'Mejora', en: 'Feature' },
    bug: { es: 'Error', en: 'Bug' },
    chore: { es: 'Mantenimiento', en: 'Chore' },
  } as Record<string, Bilingual>,
} as const;

export function statusName(value: string): Bilingual {
  return copy.statusNames[value] ?? { es: value, en: value };
}

export function priorityName(value: string): Bilingual {
  return copy.priorityNames[value] ?? { es: value, en: value };
}

export function typeName(value: string): Bilingual {
  return copy.typeNames[value] ?? { es: value, en: value };
}

export function roleName(value: string): Bilingual {
  return copy.roleNames[value] ?? { es: value, en: value };
}

export function visibilityName(value: ProjectVisibility): Bilingual {
  return value === 'private' ? copy.project.visibilityPrivate : copy.project.visibilityWorkspace;
}

export function formatDateOnly(value: string | null, lang: Lang): string {
  if (value === null || value.length === 0) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match === null) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function projectTaskCount(count: number, lang: Lang): string {
  return copy.project.taskCount[lang](count);
}

export function archivedTaskCount(count: number, lang: Lang): string {
  return copy.project.archivedTaskCount[lang](count);
}

export function listCount(count: number, lang: Lang): string {
  return copy.task.listCount[lang](count);
}
