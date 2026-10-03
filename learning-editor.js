import {EditorState} from '@codemirror/state';
import {EditorView,keymap,lineNumbers,highlightActiveLine,drawSelection} from '@codemirror/view';
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands';
import {javascript} from '@codemirror/lang-javascript';
import {syntaxHighlighting,defaultHighlightStyle,bracketMatching,indentOnInput} from '@codemirror/language';
export function createLearningEditor(parent,code,onChange){
  const editor=new EditorView({parent,state:EditorState.create({doc:code,extensions:[
    lineNumbers(),history(),drawSelection(),highlightActiveLine(),bracketMatching(),indentOnInput(),javascript(),syntaxHighlighting(defaultHighlightStyle),
    keymap.of([...defaultKeymap,...historyKeymap,indentWithTab]),
    EditorView.contentAttributes.of({'aria-label':'Exercise code','spellcheck':'false'}),
    EditorView.updateListener.of(update=>{if(update.docChanged)onChange(update.state.doc.toString());}),
    EditorView.theme({'&':{height:'100%',fontSize:'13px'},'.cm-scroller':{overflow:'auto',fontFamily:'"SFMono-Regular", Consolas, monospace',lineHeight:'1.75'},'.cm-content':{padding:'18px 0'},'.cm-gutters':{background:'#f8fafb',color:'#98a5b0',borderRight:'1px solid #edf0f2'},'.cm-line':{padding:'0 18px'},'.cm-activeLine':{background:'#edf5f980'},'&.cm-focused':{outline:'none'},'.cm-selectionBackground':{background:'#cde5f3 !important'}}),
  ]})});
  return {focus:()=>editor.focus(),destroy:()=>editor.destroy(),setCode:code=>editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:code}})};
}
