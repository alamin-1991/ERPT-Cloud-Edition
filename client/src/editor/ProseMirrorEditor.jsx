import { useEffect, useRef } from 'react';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { DOMParser as PMDOMParser, DOMSerializer, Schema } from 'prosemirror-model';
import { baseKeymap, toggleMark, setBlockType, wrapIn } from 'prosemirror-commands';
import { keymap } from 'prosemirror-keymap';
import { history, undo, redo } from 'prosemirror-history';
import { schema as basicSchema } from 'prosemirror-schema-basic';
import { addListNodes, wrapInList } from 'prosemirror-schema-list';
import { tableNodes } from 'prosemirror-tables';
import { Bold, Italic, Underline, Heading2, List, ListOrdered, Undo2, Redo2, Table2 } from 'lucide-react';
import 'prosemirror-view/style/prosemirror.css';

const tableNodeSpecs = tableNodes({ tableGroup:'block', cellContent:'block+', cellAttributes:{} });
const nodeSpecs = addListNodes(basicSchema.spec.nodes.append(tableNodeSpecs), 'paragraph block*', 'block');
const markSpecs = basicSchema.spec.marks.addToEnd('underline', {
  parseDOM:[{tag:'u'},{style:'text-decoration=underline'}],
  toDOM:()=>['u',0]
});
const schema = new Schema({nodes:nodeSpecs,marks:markSpecs});

function createDoc(html) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html || '<p></p>';
  return PMDOMParser.fromSchema(schema).parse(wrapper);
}
function serializeHtml(doc) {
  const fragment = DOMSerializer.fromSchema(schema).serializeFragment(doc.content);
  const wrapper = document.createElement('div');
  wrapper.appendChild(fragment);
  return wrapper.innerHTML;
}
function insertSampleTable(view) {
  const paragraph = () => schema.nodes.paragraph.createAndFill();
  const cells = () => Array.from({length:3},()=>schema.nodes.table_cell.createAndFill(null,[paragraph()]));
  const rows = Array.from({length:3},()=>schema.nodes.table_row.create(null,cells()));
  const table = schema.nodes.table.create(null,rows);
  const tr = view.state.tr.replaceSelectionWith(table).scrollIntoView();
  view.dispatch(tr);
  view.focus();
}

export default function ProseMirrorEditor({ value='', onChange, placeholder='Masukkan kandungan...' }) {
  const mountRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!mountRef.current) return;
    const doc = createDoc(value);
    const state = EditorState.create({
      doc,
      plugins:[history(),keymap(baseKeymap)]
    });
    const view = new EditorView(mountRef.current, {
      state,
      attributes:{ class:'pm-content', 'data-placeholder':placeholder },
      dispatchTransaction(transaction) {
        const next = view.state.apply(transaction);
        view.updateState(next);
        if (transaction.docChanged) {
          onChangeRef.current?.({ html:serializeHtml(next.doc), json:next.doc.toJSON(), text:next.doc.textBetween(0,next.doc.content.size,'\n') });
        }
      }
    });
    viewRef.current = view;
    return () => { view.destroy(); viewRef.current = null; };
    // Initial value is used when editor is mounted; parent remounts it by key when record changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = command => {
    const view = viewRef.current;
    if (!view) return;
    command(view.state, view.dispatch, view);
    view.focus();
  };
  return (
    <div className="pm-editor-shell">
      <div className="pm-toolbar">
        <button type="button" title="Bold" onClick={()=>run(toggleMark(schema.marks.strong))}><Bold size={16}/></button>
        <button type="button" title="Italic" onClick={()=>run(toggleMark(schema.marks.em))}><Italic size={16}/></button>
        <button type="button" title="Underline" onClick={()=>run(toggleMark(schema.marks.underline))}><Underline size={16}/></button>
        <span className="toolbar-divider"/>
        <button type="button" title="Heading 2" onClick={()=>run(setBlockType(schema.nodes.heading,{level:2}))}><Heading2 size={16}/></button>
        <button type="button" title="Bullet list" onClick={()=>run(wrapInList(schema.nodes.bullet_list))}><List size={16}/></button>
        <button type="button" title="Numbered list" onClick={()=>run(wrapInList(schema.nodes.ordered_list))}><ListOrdered size={16}/></button>
        <span className="toolbar-divider"/>
        <button type="button" title="Undo" onClick={()=>run(undo)}><Undo2 size={16}/></button>
        <button type="button" title="Redo" onClick={()=>run(redo)}><Redo2 size={16}/></button>
        <button type="button" title="Insert table" onClick={()=>{if(viewRef.current)insertSampleTable(viewRef.current);}}><Table2 size={16}/></button>
      </div>
      <div className="pm-mount" ref={mountRef}/>
    </div>
  );
}
