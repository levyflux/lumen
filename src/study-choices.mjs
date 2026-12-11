import {installWidgetStyles} from './widget-styles.mjs';
export function mountStudyChoices({root,overlays,panes,choices,selected,sync,onChange}){
 if(typeof __DIRECT_ONLY__!=='undefined'&&__DIRECT_ONLY__)installWidgetStyles(root.getRootNode());
  const document=root.ownerDocument,noSelection='关闭';
  const groups=[
    [{label:'主图叠加',children:overlays.options}],
    panes.querySelectorAll('optgroup')
  ];
  groups.forEach((parts,group)=>{
    for (const part of parts) {
      const fieldset = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = part.dataset?.uiSource||part.label;
      fieldset.append(legend);
      const row = document.createElement('div');
      row.className = 'study-choice-grid';
      for (const option of part.children) {
        const key = option.value;
        if (key === noSelection || key === 'combined') continue;
        const label = document.createElement('label');
        label.className = 'study-choice';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.dataset.indicator = key;
        input.checked = selected[group].has(key);
        const text = document.createElement('span');
        text.textContent = option.dataset.uiSource||option.text;
        label.append(input,text);
        row.append(label);
        choices[group].set(key,input);
        input.addEventListener('change', () => {
          if (input.checked) selected[group].add(key);
          else selected[group].delete(key);
          sync(group);
          onChange(input.checked?[key]:[]);
        });
      }
      fieldset.append(row);
      root.append(fieldset);
    }
  });
}
