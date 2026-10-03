import {EditorState} from '@codemirror/state';
import {EditorView,keymap,lineNumbers,highlightActiveLine,highlightActiveLineGutter,highlightSpecialChars,drawSelection,rectangularSelection} from '@codemirror/view';
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands';
import {javascript} from '@codemirror/lang-javascript';
import {python} from '@codemirror/lang-python';
import {search,searchKeymap,highlightSelectionMatches,openSearchPanel} from '@codemirror/search';
import {closeBrackets,closeBracketsKeymap} from '@codemirror/autocomplete';
import {syntaxHighlighting,defaultHighlightStyle,bracketMatching,indentOnInput,indentUnit,foldGutter,foldKeymap} from '@codemirror/language';
export function createLearningEditor(parent,code,onChange,{language='javascript',onCursor=()=>{}}={}){
  const reportCursor=state=>{const head=state.selection.main.head,line=state.doc.lineAt(head);onCursor({line:line.number,column:head-line.from+1});};
  const editor=new EditorView({parent,state:EditorState.create({doc:code,extensions:[
    lineNumbers(),history(),drawSelection(),highlightActiveLine(),highlightActiveLineGutter(),highlightSpecialChars(),rectangularSelection(),bracketMatching(),closeBrackets(),indentOnInput(),
    language==='python'?python():javascript(),syntaxHighlighting(defaultHighlightStyle),foldGutter(),search({top:true}),highlightSelectionMatches(),
    EditorState.tabSize.of(language==='python'?4:2),indentUnit.of(language==='python'?'    ':'  '),
    keymap.of([...closeBracketsKeymap,...defaultKeymap,...historyKeymap,...searchKeymap,...foldKeymap,indentWithTab]),
    EditorView.contentAttributes.of({'aria-label':'Exercise code','spellcheck':'false'}),
    EditorView.updateListener.of(update=>{if(update.docChanged)onChange(update.state.doc.toString());if(update.docChanged||update.selectionSet)reportCursor(update.state);}),
    EditorView.theme({'&':{height:'100%',fontSize:'13px'},'.cm-scroller':{overflow:'auto',fontFamily:'"SFMono-Regular", Consolas, monospace',lineHeight:'1.75'},'.cm-content':{padding:'18px 0'},'.cm-gutters':{background:'#f8fafb',color:'#98a5b0',borderRight:'1px solid #edf0f2'},'.cm-line':{padding:'0 18px'},'.cm-activeLine':{background:'#edf5f980'},'&.cm-focused':{outline:'none'},'.cm-selectionBackground':{background:'#cde5f3 !important'},'.cm-panels':{background:'#f4f8fa',color:'#496a7d'},'.cm-textfield':{background:'white',border:'1px solid #cbdce5',borderRadius:'3px'}}),
  ]})});
  reportCursor(editor.state);
  return {focus:()=>editor.focus(),find:()=>openSearchPanel(editor),destroy:()=>editor.destroy(),setCode:code=>editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:code}})};
}
