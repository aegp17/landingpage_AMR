export const MEASURES = [
  { term: 'software', topic: 'programming', id: 'ms0_48', value: 0.48, root: 'td1' },
  { term: 'software', topic: 'software_installation', id: 'ms0_30', value: 0.3, root: 'td11' },
  { term: 'software', topic: 'software_debugging', id: 'ms0_52', value: 0.52, root: 'td12' }
];

export const counterfactual = (threshold) => `fof(termBelongsTopic, axiom, (
  ! [T,Tr,Ms,Us,TD] : (
    ( relationMeasure(T, Tr, Ms, TD) & isGreaterThan(Ms, Us) )
    => termBelongsTopic(T, TD) ) )).
fof(termBelongsSeveralTopics, axiom, (
  ! [T,TD1,TD2] : (
    ( termBelongsTopic(T, TD1) & termBelongsTopic(T, TD2) & isDifferent(TD1, TD2) )
    => termBelongsSeveralTopics(T) ) )).
${MEASURES.map((m, i) => `fof(relationMeasure${i + 1}, axiom, relationMeasure(${m.term}, ${m.topic}, ${m.id}, ${m.root})).`).join('\n')}
${MEASURES.filter((m) => m.value > threshold).map((m, i) => `fof(isGreaterThan${i + 1}, axiom, isGreaterThan(${m.id}, threshold)).`).join('\n')}
fof(isDifferent1, axiom, isDifferent(td1, td12)).
fof(conjecture, conjecture, ( termBelongsSeveralTopics(software) )).`;

export const PHENOMENA = [
  {
    id: 'vaguedad',
    name: 'Vaguedad',
    page: 'Tabla 4.12',
    question: '¿«Hardware knowledge» es conocimiento o habilidad?',
    answer: 'Su patrón lingüístico dice conocimiento; quien redactó el perfil lo usa como habilidad y como competencia. El patrón es ambivalente.',
    source: `fof(hasAmbivalentPattern, axiom, (
  ! [T,P,K,C1,C2] : (
    ( hasPattern(T, P) & isPattern(P, K)
      & isInterpretedAs(T, C1) & isInterpretedAs(T, C2)
      & isDifferent(K, C1) & isDifferent(K, C2) & isDifferent(C1, C2) )
    => hasAmbivalentPattern(T, P) ) )).
fof(hasPattern1, axiom, hasPattern(hardware_knowledge, nc_sp_nc)).
fof(isInterpretedAs1, axiom, isInterpretedAs(hardware_knowledge, competence)).
fof(isInterpretedAs2, axiom, isInterpretedAs(hardware_knowledge, skill)).
fof(isPattern1, axiom, isPattern(nc_sp_nc, knowledge)).
fof(isDifferent1, axiom, isDifferent(knowledge, competence)).
fof(isDifferent2, axiom, isDifferent(knowledge, skill)).
fof(isDifferent3, axiom, isDifferent(competence, skill)).
fof(conjecture1, conjecture, ( hasAmbivalentPattern(hardware_knowledge, nc_sp_nc) )).`,
    printed: `fof(hasAmbivalentPattern, axiom, ( ! [T,P,C1,C2] : ( ( hasPattern(T, P) & isInterpretedAs(T, C1) & isInterpretedAs(P, C2) & isDifferent(C1,P) & isDifferent(C2,P) ) => hasAmbivalentPattern(T, P) ) )).
fof(hasPattern1, axiom, hasPattern(hardware_knowledge, nc_sp_nc)).
fof(isInterpretedAs1, axiom, isInterpretedAs(hardware_knowledge, competence)).
fof(isInterpretedAs2, axiom, isInterpretedAs(hardware_knowledge, skill)).
fof(isPattern1, axiom, isPattern(nc_sp_nc, knowledge)).
fof(isDifferent1, axiom, isDifferent(knowledge, competence)).
fof(isDifferent2, axiom, isDifferent(knowledge, skill)).
fof(conjecture1, conjecture, ( hasAmbivalentPattern(hardware_knowledge, nc_sp_nc) )).`,
    adjustment: 'La interpretación se pide al término y no al patrón, y la diferencia se compara con el tipo del patrón (isPattern). Se añade que competencia y habilidad son distintas.'
  },
  {
    id: 'contingentes',
    name: 'Declaraciones contingentes',
    page: 'Tabla 4.14',
    question: '¿En qué nivel cognitivo queda «design and plan»?',
    answer: 'Design y plan son sinónimos, pero uno está en síntesis y el otro en aplicación. No se puede fijar un único nivel de aprendizaje.',
    source: `fof(termBelongsSeveralCognitiveLevels, axiom, (
  ! [Th,Tb,Nc1,Nc2] : (
    ( isSynonymous(Th, Tb) & belongsCognitiveLevel(Th, Nc1)
      & belongsCognitiveLevel(Tb, Nc2) & isDifferent(Nc1, Nc2) )
    => termBelongsSeveralCognitiveLevels(Th) ) )).
fof(termsRelatedVerbBelongSeveralCognitiveLevels, axiom, (
  ! [Th1,Th2,Nc1,Nc2] : (
    ( belongsCognitiveLevel(Th1, Nc1) & belongsCognitiveLevel(Th2, Nc2) & isDifferent(Nc1, Nc2) )
    => termsRelatedVerbBelongSeveralCognitiveLevels(Th1, Th2) ) )).
fof(termsBelongSeveralCognitiveLevels, axiom, (
  ! [Th1,Th2] : (
    ( termsRelatedVerbBelongSeveralCognitiveLevels(Th1, Th2) )
    => termsBelongSeveralCognitiveLevels(Th1, Th2) ) )).
fof(isDifferent1, axiom, isDifferent(synthesis, knowledge)).
fof(isDifferent2, axiom, isDifferent(synthesis, aplication)).
fof(isDifferent3, axiom, isDifferent(aplication, synthesis)).
fof(isSynonymous1, axiom, isSynonymous(design, sketch)).
fof(isSynonymous2, axiom, isSynonymous(design, plan)).
fof(isSynonymous3, axiom, isSynonymous(plan, sketch)).
fof(belongsCognitiveLevel1, axiom, belongsCognitiveLevel(design, synthesis)).
fof(belongsCognitiveLevel2, axiom, belongsCognitiveLevel(sketch, synthesis)).
fof(belongsCognitiveLevel22, axiom, belongsCognitiveLevel(sketch, knowledge)).
fof(belongsCognitiveLevel3, axiom, belongsCognitiveLevel(plan, aplication)).
fof(conjecture1, conjecture, ( termsBelongSeveralCognitiveLevels(design, plan) )).
fof(conjecture2, conjecture, ( termBelongsSeveralCognitiveLevels(design) )).`,
    adjustment: 'Se unifican los nombres de los predicados del segundo y el tercer axioma, que en el texto varían entre termsBelongs… y termsBelong…. Del tercero se usa solo la parte que relaciona los dos verbos. El resultado es el mismo.'
  },
  {
    id: 'ficticio',
    name: 'Discurso ficticio',
    page: 'Tabla 4.16',
    question: '¿«Industrial process control» está en la sección que le toca?',
    answer: 'Es un conocimiento, pero el perfil lo presenta en la sección de competencias. La frase es ficticia.',
    source: `fof(isFictitiousPhrase, axiom, (
  ! [T,C1,C2] : (
    ( isLocated(T, C1) & isComponent(T, C2) & isDifferent(C1, C2) )
    => isFictitiousPhrase(T, C1) ) )).
fof(isComponent1, axiom, isComponent(industrial_process_control, knowledge)).
fof(isComponent2, axiom, isComponent(industrial_process_control, competencies)).
fof(isLocated1, axiom, isLocated(industrial_process_control, competencies)).
fof(isDifferent1, axiom, isDifferent(competencies, knowledge)).
fof(isDifferent2, axiom, isDifferent(knowledge, competencies)).
fof(conjecture1, conjecture, ( isFictitiousPhrase(industrial_process_control, competencies) )).`,
    printed: `fof(isFictitiousPhrase, axiom, ( ! [T,P,C1,C2] : ( ( isLocated(T, C1) & isComponent(T, C2) & isDifferent(C1,C2) ) => isFictitiousPhrase(T) ) )).
fof(isComponent1, axiom, isComponent(industrial_processes_control, knowledge)).
fof(isComponent2, axiom, isComponent(industrial_process_control, competencies)).
fof(isLocated1, axiom, isLocated(industrial_process_control, competencies)).
fof(isDifferent1, axiom, isDifferent(competencies, knowledge)).
fof(isDifferent2, axiom, isDifferent(knowledge, competencies)).
fof(conjecture1, conjecture, ( isFictitiousPhrase(industrial_process_control, competencies) )).`,
    adjustment: 'El predicado de la conclusión lleva también la sección, como en la conjetura, y el término se escribe igual en todos los hechos (industrial_process_control).'
  },
  {
    id: 'presuposicion',
    name: 'Falla de presuposición',
    page: 'Tabla 4.18',
    question: '¿«Java knowledge» es experiencia?',
    answer: 'El perfil lo presupone en experiencia y su patrón lingüístico es de conocimiento. La presuposición falla.',
    source: `fof(isPresuppositionFailure, axiom, (
  ! [T,P,C1,C2] : (
    ( hasPattern(T, P) & isLocatedIn(T, C1) & isPattern(P, C2) & isDifferent(C1, C2) )
    => isPresuppositionFailure(T) ) )).
fof(hasPattern1, axiom, hasPattern(java_knowledge, nc_aq)).
fof(isLocatedIn1, axiom, isLocatedIn(java_knowledge, experience)).
fof(isPattern1, axiom, isPattern(nc_aq, knowledge)).
fof(isDifferent1, axiom, isDifferent(experience, knowledge)).
fof(conjecture1, conjecture, ( isPresuppositionFailure(java_knowledge) )).`
  },
  {
    id: 'contrafactico',
    name: 'Razonamiento contrafáctico',
    page: 'Tabla 4.20',
    question: '¿«Software» pertenece a varios temas?',
    answer: 'Depende de dónde se ponga el umbral de similitud. Con 0,45 pertenece a dos temas raíz; con 0,51, solo a uno.',
    threshold: 0.45
  }
];
