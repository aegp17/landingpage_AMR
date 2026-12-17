export const ARCHITECTURES = {
  city: {
    title: 'MiSCi con su capa de datos enlazados',
    groups: [
      { title: 'Ciudad', nodes: [['phys', 'Personas y sensores', ''], ['hss', 'Sistemas inteligentes', 'Salud, movilidad']] },
      { title: 'Gestión', nodes: [['cza', 'CzA', 'Ciudadanos'], ['da', 'DA', 'Dispositivos'], ['appa', 'AppA', 'Aplicaciones'], ['ka', 'KA', 'Conocimiento']] },
      { title: 'Servicios', nodes: [['cx', 'Cx WS', 'Contexto'], ['mo', 'MO WS', 'Ontologías']] },
      { title: 'Capa de datos enlazados', strong: true, nodes: [['ilda', 'ILDA', 'Datos internos'], ['elda', 'ELDA', 'Datos externos'], ['ldia', 'LDIA', 'Enlaza y publica'], ['ldka', 'LDKA', 'Genera conocimiento']] },
      { title: 'Internet', nodes: [['web', 'Redes y web', ''], ['lod', 'DBpedia', 'Nube de datos enlazados']] }
    ],
    edges: ['phys>cza', 'phys>da', 'hss>appa', 'cza>ilda', 'da>ilda', 'appa>ilda', 'ilda>cx', 'ilda>mo', 'ilda>ldia', 'web>elda', 'elda>ldia', 'ldia>lod', 'cza>appa', 'appa>ldka', 'mo>ldka', 'appa>ka', 'ka>ldka']
  },
  hrs: {
    title: 'Sistema híbrido de recomendación',
    groups: [
      { title: 'Entradas', nodes: [['poq', 'Problema o consulta', 'Axiomas y conjeturas'], ['local', 'Perfil local', 'Opiniones médicas'], ['ld', 'Datos enlazados', 'DBpedia']] },
      { title: 'Gestores', nodes: [['cm', 'CM', 'Control'], ['vm', 'VM', 'Vocabularios'], ['qm', 'QM', 'Consultas'], ['conm', 'ConM', 'Conversión'], ['rm', 'RM', 'Recomendación']] },
      { title: 'Motores de razonamiento', strong: true, nodes: [['dele', 'DeLE', 'Lógica descriptiva'], ['dile', 'DiLE', 'Lógica dialéctica']] },
      { title: 'Salida', nodes: [['out', 'Recomendaciones', '']] }
    ],
    edges: ['poq>cm', 'cm>dile', 'cm>vm', 'vm>qm', 'qm>dele', 'dele>ld', 'dele>local', 'rm>conm', 'qm>rm', 'rm>dile', 'rm>ld', 'rm>out']
  },
  meta: {
    title: 'Arquitectura de meta-aprendizaje',
    groups: [
      { title: 'Fuentes de conocimiento', nodes: [['ld', 'Datos enlazados', 'Catálogos abiertos'], ['own', 'Datos propios', 'CSV']] },
      { title: 'Meta-conocimiento', strong: true, nodes: [['algo', 'Meta-algoritmo', 'Decide el camino'], ['mds', 'Meta-Dataset', ''], ['mfe', 'Meta-Feature', ''], ['mte', 'Meta-Technique', ''], ['mmo', 'Meta-Model', '']] },
      { title: 'Modelado del conocimiento', nodes: [['de', 'Ingeniería de datos', 'Preparar, transferir, generar'], ['fe', 'Ingeniería de características', 'Escalar, seleccionar'], ['me', 'Ingeniería de modelos', 'Construir, ajustar']] }
    ],
    edges: ['own>de', 'ld>de', 'de>algo', 'algo>mmo', 'algo>mds', 'algo>mte', 'mmo>me', 'mds>de', 'de>mds', 'mfe>fe', 'fe>me', 'me>mmo', 'algo>mfe']
  },
  onto: {
    title: 'Generador automático de ontologías (AOGS)',
    groups: [
      { title: 'Servicios web', nodes: [['client', 'Solicitud', 'Términos y umbral'], ['ksm', 'KSM', 'Gestiona fuentes'], ['og', 'OG', 'Genera ontologías']] },
      { title: 'Base de conocimiento', nodes: [['adds', 'AddS', 'Añade fuentes'], ['sl', 'SL', 'Lista de fuentes'], ['dels', 'DelS', 'Quita fuentes'], ['od', 'OD', 'Ontologías']] },
      { title: 'Generador de conocimiento', strong: true, nodes: [['boc', 'BOC', 'Ontología base'], ['ss', 'SS', 'Busca similares'], ['oa', 'OA', 'Pondera y filtra'], ['sm', 'SM', 'Integra'], ['dli', 'DLi', 'Enlaza'], ['ef', 'EF', 'Exporta']] }
    ],
    edges: ['client>ksm', 'adds>od', 'client>og', 'og>boc', 'boc>ss', 'od>ss', 'ss>oa', 'oa>sm', 'sm>od', 'sm>dli', 'dli>ef', 'ef>og']
  }
};

export const FLOW_ROUTE = {
  acq: ['own', 'de'], prep: ['de', 'algo'], d1: ['algo', 'mmo'], d2: ['algo', 'mmo'], d3: ['algo', 'mds'], d4: ['algo', 'mds'],
  mtransfer: ['mmo', 'me'], ptransfer: ['mmo', 'me'], selmodel: ['algo', 'mmo'], seldata: ['algo', 'mds'], dtransfer: ['mds', 'de'], synth: ['mds', 'de'],
  metads: ['de', 'mds'], selfeat: ['algo', 'mfe'], feat: ['mfe', 'fe'], create: ['fe', 'me'], metamodel: ['me', 'mmo'], end: ['algo', 'mmo']
};
