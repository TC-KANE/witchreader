// Conservative local rules. Direct assignments from the reader always take precedence.
function words(text){
 return String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ')
}
const academic=/\b(apuntes|temario|parcial|examen|tp [0-9]+|trabajo practico|guia de (ejercicios|estudio|trabajos|problemas)|manual (tecnico|de|del)|tesis|monografia|cuadernillo|material de estudio|catedra|didactica|textbook|workbook|study guide|syllabus|lecture notes|technical manual|curso de|paper cientifico|ficha tecnica|documentacion tecnica)\b/
const discipline=/\b(algebra|calculo diferencial|fisica|quimica|matematicas?|geometria|estadistica|trigonometria|programacion|anatomia|ingenieria|biologia|microeconomia|macroeconomia|fisiologia|electronica|bioquimica|histologia|computer science|calculus|psychology|medicine|engineering|tecnologia|educacion|education|pedagogia|pedagogy|chemistry|mathematics|psychology|medicina|psicologia)\b/
const evidence=[/\b(universidad|facultad|university|catedra)\b/,/\b(bibliografia|referencias bibliograficas|references|doi 10)\b/,/\b(ejercicios|cuestionario|evaluacion|problemas resueltos|exercises)\b/,/\b(objetivos de aprendizaje|objetivos especificos|learning objectives|competencias)\b/,/\b(abstract|palabras clave|keywords)\b/,/\b(asignatura|docente|alumno|course|semestre|unidad [0-9]+)\b/]
export function studyHint(title,meta='',sample=''){
 const name=words(title),head=words(title+' '+meta),body=words(sample)
 if(academic.test(name))return true
 if(/\b(novela|poesia|cuentos|ficcion|fiction|fantasy|novel|poetry|romance)\b/.test(head))return false
 if(academic.test(head)||discipline.test(head))return true
 return Number(academic.test(body))+Number(discipline.test(body))+evidence.filter(re=>re.test(body)).length>=2
}
export async function classify(data,name){
 const title=name+' '+(data.title||''),meta=[data.subject,data.extra,data.author].join(' ')
 if(studyHint(title,meta))return true
 try{
  let sample=''
  for(let i=0;i<Math.min(3,data.count);i++){
   const text=data.doc?(await (await data.doc.getPage(i+1)).getTextContent()).items.map(n=>n.str).join(' '):data.pages[i].part.textContent
   sample+=' '+text.slice(0,4500)
  }
  return studyHint(title,meta,sample)
 }catch{return false}
}
