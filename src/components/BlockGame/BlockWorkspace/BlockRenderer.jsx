import React, { useRef, useState, useLayoutEffect } from 'react';
import { BLOCK_DEFINITIONS, BLOCK_TYPES } from './blockDefinitions.js';
import ExpressionEditor from './ExpressionEditor.jsx';
import ConditionEditor from './ConditionEditor.jsx';
import {isReporter,reporterValue} from './reporterBlocks.js';
import ReporterInput from './ReporterInput.jsx';
import BlockSvgShape from './BlockSvgShape';

export default function BlockRenderer({
  block,
  compact = false,
  isToolbox = false,
  isGhost = false,
  activeBlockId = null,
  onStartDrag,
  onParamChange,
  dropTarget = null,
}) {
  const def = BLOCK_DEFINITIONS[block.type] || {};
  const isHat = def.kind === 'hat';
  const isCBlock = def.kind === 'c_block';
  const isExecuting = activeBlockId === block.id;

  const contentRef = useRef(null);
  const [contentWidth, setContentWidth] = useState(130);

  // Measure content width dynamically
  useLayoutEffect(() => {
    if (contentRef.current) {
      const outerWidth = contentRef.current.scrollWidth || contentRef.current.offsetWidth;
      const measured = compact ? Math.max(60, outerWidth - 24) : outerWidth;
      if (measured && Math.abs(measured - contentWidth) > 1) {
        setContentWidth(Math.max(compact ? 60 : 80, measured));
      }
    }
  }, [block.type, block.params, def.label, compact]);

  // Drag start handler
  const handlePointerDown = (e) => {
    if (['SELECT','OPTION','INPUT'].includes(e.target.tagName)) {
      return; // allow select dropdown interaction
    }
    if (isHat) {
      return; // "When Start clicked" is fixed
    }
    e.stopPropagation();
    onStartDrag?.(block, e);
  };

  const handleSelectChange = (paramName, value) => {
    onParamChange?.(block.id, paramName, value);
  };

  // Render internal block text and dropdown pills
  const renderContent = () => {
    if (isHat) {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span>{def.label}</span>
        </span>
      );
    }

    if (['branch_if','if_condition','repeat_until'].includes(block.type)) return <span style={{display:'inline-flex',alignItems:'center',gap:6}}>{def.label}<ConditionEditor toolbox={isToolbox} value={block.params?.condition} onChange={condition=>handleSelectChange('condition',condition)} target={{blockId:block.id,param:'condition',path:[]}} onStartDrag={onStartDrag} dropTarget={dropTarget} disabled={isExecuting||isGhost}/></span>;
    if (['set_variable','add_variable','send_variable','repeat_variable'].includes(block.type)) return <span style={{display:'inline-flex',alignItems:'center',gap:5}}>{block.type==='add_variable'?'change':block.type==='repeat_variable'?'repeat':def.label}{block.type!=='repeat_variable'&&<select aria-label="Variable name" value={block.params?.name || 'variable'} disabled={isExecuting||isGhost} onPointerDown={e=>e.stopPropagation()} onChange={e=>handleSelectChange('name',e.target.value)}>{['variable','minerals','A','B','C','D'].map(v=><option key={v}>{v}</option>)}</select>}{['set_variable','add_variable'].includes(block.type)&&<span>{block.type==='set_variable'?'=':'by'}</span>}{block.type!=='send_variable'&&<ExpressionEditor toolbox={isToolbox} target={{blockId:block.id,param:'value',path:[]}} onStartDrag={onStartDrag} dropTarget={dropTarget} value={block.params?.value} onChange={value=>handleSelectChange('value',value)} disabled={isExecuting||isGhost}/ >}{block.type==='repeat_variable'&&<span>times</span>}</span>;
    if (block.type.startsWith('change_')) return <span style={{display:'inline-flex',alignItems:'center',gap:5}}><span>{def.label}</span><span className="block-dropdown-pill" style={{position:'relative'}}><span>{block.params?.amount ?? def.params[0].default} ▾</span><select aria-label={def.label} className="block-select-input" value={block.params?.amount ?? def.params[0].default} onChange={e=>handleSelectChange('amount',Number(e.target.value))} disabled={isExecuting||isGhost}>{def.params[0].options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></span></span>;
    if (block.type.startsWith('go_to_')) return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span>go to X</span>{def.params.map((param, i) => <React.Fragment key={param.name}>{i === 1 && <span>Y</span>}<span className="block-dropdown-pill" style={{ position: 'relative' }}><span>{block.params?.[param.name] ?? param.default} ▾</span><select aria-label={`Coordinate ${param.name.toUpperCase()}`} className="block-select-input" value={block.params?.[param.name] ?? param.default} onChange={e => handleSelectChange(param.name, Number(e.target.value))} disabled={isExecuting||isGhost}>{param.options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}</select></span></React.Fragment>)}</span>;
    if ((block.type === BLOCK_TYPES.POINT_DIRECTION || block.type === 'collect_direction')) {
      const currentDir = block.params?.direction ?? 90;
      const paramDef = def.params[0];
      const selectedOption =
        paramDef.options.find((o) => o.value === Number(currentDir)) || paramDef.options[1];

      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span>point in direction</span>
          <span className="block-dropdown-pill" style={{ position: 'relative' }}>
            <span>{selectedOption.label} ▾</span>
            <select
              className="block-select-input"
              value={currentDir}
              onChange={(e) => handleSelectChange('direction', Number(e.target.value))}
              disabled={isExecuting||isGhost}
            >
              {paramDef.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </span>
        </span>
      );
    }

    if (['artist_move','artist_turn'].includes(block.type)) return <span style={{display:'inline-flex',alignItems:'center',gap:5}}><span>{def.label}</span>{def.params.map((param,i)=>{
      const value=block.params?.[param.name]??param.default;
      return <React.Fragment key={param.name}>{i===1&&block.type==='artist_move'&&<span>by</span>}<span className="block-dropdown-pill" style={{position:'relative',background:'#b9dfd0',color:'#244d40'}}><span>{param.options.find(o=>String(o.value)===String(value))?.label??value} ▾</span><select aria-label={param.name} className="block-select-input" value={value} disabled={isExecuting||isGhost} onChange={e=>handleSelectChange(param.name,typeof param.default==='number'?Number(e.target.value):e.target.value)}>{param.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></span></React.Fragment>;
    })}</span>;

    if (block.type === BLOCK_TYPES.REPEAT) {
      const times = block.params?.times ?? 2;
      const paramDef = def.params[0];

      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span>repeat</span>
          <span className="block-dropdown-pill" style={{ position: 'relative' }}>
            <span>{times} ▾</span>
            <select
              className="block-select-input"
              value={times}
              onChange={(e) => handleSelectChange('times', Number(e.target.value))}
              disabled={isExecuting||isGhost}
            >
              {paramDef.options.map((num) => (
                <option key={num} value={num}>
                  {num}
                </option>
              ))}
            </select>
          </span>
          <span>times</span>
        </span>
      );
    }

    if (block.type === BLOCK_TYPES.TURN_DIRECTION) {
      const dir = block.params?.direction || 'left';
      const paramDef = def.params[0];
      const selectedOption =
        paramDef.options.find((o) => o.value === dir) || paramDef.options[0];

      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span>turn</span>
          <span className="block-dropdown-pill" style={{ position: 'relative' }}>
            <span>{selectedOption.label} ▾</span>
            <select
              className="block-select-input"
              value={dir}
              onChange={(e) => handleSelectChange('direction', e.target.value)}
              disabled={isExecuting||isGhost}
            >
              {paramDef.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </span>
        </span>
      );
    }

    if (
      block.type === BLOCK_TYPES.TURN_CLOCKWISE ||
      block.type === BLOCK_TYPES.TURN_COUNTERCLOCKWISE
    ) {
      const angle = block.params?.angle ?? 30;
      const paramDef = def.params[0];

      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span>{def.label}</span>
          <span className="block-dropdown-pill" style={{ position: 'relative' }}>
            <span>{angle} ▾</span>
            <select
              className="block-select-input"
              value={angle}
              onChange={(e) => handleSelectChange('angle', Number(e.target.value))}
              disabled={isExecuting||isGhost}
            >
              {paramDef.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </span>
        </span>
      );
    }

    // Default simple statement label (e.g. destroy, water, move forward)
    return <span>{def.label}</span>;
  };

  if(isReporter(block)) return <div className="reporter-block" data-block-id={block.id} data-block-type={block.type} style={{'--reporter-color':def.color}} onPointerDown={handlePointerDown}><ReporterInput value={reporterValue(block)} accept={def.output} target={isToolbox||isGhost?undefined:{blockId:block.id,param:'expression',path:[]}} onChange={expression=>handleSelectChange('expression',expression)} onStartDrag={onStartDrag} dropTarget={dropTarget} disabled={isExecuting||isGhost} toolbox={isToolbox}/></div>;
  const blockHeight = compact ? 24 : 34;
  const totalWidth = contentWidth + 24;

  if (block.type === 'if_else') return <div className="reference-if-else" data-block-id={block.id}>{(block.children||[]).map(branch=><BlockRenderer key={branch.id} block={branch} compact={compact} isToolbox={isToolbox} isGhost={isGhost} activeBlockId={activeBlockId} onStartDrag={(b,e)=>onStartDrag?.(b.id===branch.id?block:b,e)} onParamChange={onParamChange} dropTarget={dropTarget}/>)}</div>;
  // C-Block (Repeat) Rendering
  if (isCBlock) {
    const activeTargetId = dropTarget?.targetId || dropTarget?.blockId;
    const isTargetInside = activeTargetId === block.id && dropTarget?.position === 'inside';
    const bottomBracketWidth = Math.max(72, Math.min(100, totalWidth * 0.65));

    return (
      <div
        className={`block-node-wrapper c-block-root ${isExecuting ? 'is-executing' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          position: 'relative',
        }}
      >
        {/* Top Header Bar of C-Block */}
        <div
          data-block-id={block.id}
          data-block-type={block.type}
          data-c-header="true"
          onPointerDown={handlePointerDown}
          style={{
            position: 'relative',
            width: `${totalWidth}px`,
            height: `${blockHeight}px`,
            cursor: 'grab',
            userSelect: 'none',
          }}
        >
          {/* Vector SVG interlocking shape */}
          <BlockSvgShape
            width={totalWidth}
            height={blockHeight}
            type="c_header"
            color={def.color || '#20B26C'}
            darkColor={def.darkColor || '#16804D'}
            isExecuting={isExecuting}
          />

          {/* HTML content layer */}
          <div
            ref={contentRef}
            style={{
              position: 'relative',
              zIndex: 1,
              padding: '0 12px 0 14px',
              height: '100%',
              display: 'inline-flex',
              alignItems: 'center',
              color: '#ffffff',
              fontSize: compact ? '12px' : '12.5px',
              fontWeight: compact ? 400 : 700,
              whiteSpace: 'nowrap',
            }}
          >
            {renderContent()}
          </div>
        </div>

        {/* Middle: Spine and Children Slot */}
        <div
          className="block-c-slot-container"
          style={{
            display: 'flex',
            width: '100%',
            position: 'relative',
            marginTop: '0px', // Header and child connectors share the same baseline
            zIndex: 1,
          }}
        >
          {/* Left Vertical Spine (width: 16px) */}
          <div
            className="block-c-spine"
            style={{
              width: '16px',
              backgroundColor: def.color || '#20B26C',
              borderLeft: `1.2px solid ${def.darkColor || '#16804D'}`,
              borderRight: `1.2px solid ${def.darkColor || '#16804D'}`,
              boxSizing: 'border-box',
              flexShrink: 0,
            }}
          />

          {/* Children Slot (NO LIMIT on capacity!) */}
          <div
            className="block-c-slot"
            data-slot-for={block.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              flex: 1,
              minHeight: block.children?.length ? '0px' : (compact ? '24px' : '34px'),
              padding: '0px',
              background: isTargetInside ? 'rgba(250, 204, 21, 0.25)' : 'transparent',
              borderRadius: '4px',
              transition: 'background 0.15s ease',
            }}
          >
            {Array.isArray(block.children) && block.children.length > 0 ? (
              <div
                data-slot-for={block.id}
                style={{ display: 'flex', flexDirection: 'column', width: '100%' }}
              >
                {block.children.map((childBlock, cIdx) => {
                  const isChildBefore =
                    activeTargetId === childBlock.id && dropTarget?.position === 'before';
                  const isChildAfter =
                    activeTargetId === childBlock.id && dropTarget?.position === 'after';

                  return (
                    <React.Fragment key={childBlock.id}>
                      {isChildBefore && <div className="block-drop-indicator" />}
                      <div style={{ display: 'block', marginTop: '0px' }}>
                        <BlockRenderer compact={compact}
                          block={childBlock}
                          activeBlockId={activeBlockId}
                          onStartDrag={onStartDrag}
                          onParamChange={onParamChange}
                          dropTarget={dropTarget}
                        />
                      </div>
                      {isChildAfter && <div className="block-drop-indicator" />}
                    </React.Fragment>
                  );
                })}
                {isTargetInside && <div className="block-drop-indicator" />}
              </div>
            ) : (
              <div
                data-slot-for={block.id}
                data-slot-placeholder-for={block.id}
                style={{
                  height: compact ? '20px' : '28px',
                  minWidth: compact ? '40px' : '140px',
                  maxWidth: compact ? '80px' : '220px',
                  border: isTargetInside ? '2px dashed #f59e0b' : '1.5px dashed #a7f3d0',
                  borderRadius: '6px',
                  margin: '2px 0 4px 4px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 12px',
                  color: isTargetInside ? '#b45309' : '#047857',
                  fontSize: '11px',
                  fontWeight: compact ? 400 : 700,
                  background: isTargetInside ? '#fef3c7' : 'rgba(255, 255, 255, 0.45)',
                  cursor: 'pointer',
                  pointerEvents: 'auto',
                }}
              >
                drop commands here
              </div>
            )}
          </div>
        </div>

        {/* Bottom Bracket of C-Block */}
        <div
          data-block-id={block.id}
          data-block-type={block.type}
          data-c-bottom="true"
          style={{
            position: 'relative',
            width: `${bottomBracketWidth}px`,
            height: '14px',
            marginTop: '0px', // Keep the last child tongue aligned with the floor socket
            cursor: 'grab',
            userSelect: 'none',
            zIndex: 2,
          }}
        >
          <BlockSvgShape
            width={bottomBracketWidth}
            height={14}
            type="c_bottom"
            color={def.color || '#20B26C'}
            darkColor={def.darkColor || '#16804D'}
            isExecuting={isExecuting}
          />
        </div>
      </div>
    );
  }

  // Standard Statement Block or Hat Block
  const shapeType = isHat ? 'hat' : 'statement';

  return (
    <div
      className={`block-node-wrapper ${isExecuting ? 'is-executing' : ''} ${isGhost ? 'is-dragging' : ''}`}
      style={{
        display: 'block',
        width: 'max-content',
        position: 'relative',
        userSelect: 'none',
      }}
      data-block-id={block.id}
      data-block-type={block.type}
    >
      <div
        data-block-id={block.id}
        data-block-type={block.type}
        onPointerDown={handlePointerDown}
        style={{
          position: 'relative',
          width: `${totalWidth}px`,
          height: `${blockHeight}px`,
          cursor: isHat ? 'default' : 'grab',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {/* Exact Puzzle Notch Vector SVG Shape */}
        <BlockSvgShape
          width={totalWidth}
          height={blockHeight}
          type={shapeType}
          color={def.color || '#995ba5'}
          darkColor={def.darkColor || '#6B4284'}
          isExecuting={isExecuting}
        />

        {/* Content Layer */}
        <div
          ref={contentRef}
          style={{
            position: 'relative',
            zIndex: 1,
            padding: isHat ? '0 14px 0 16px' : '0 12px 0 14px',
            height: '100%',
            display: 'inline-flex',
            alignItems: 'center',
            color: '#ffffff',
            fontSize: compact ? '12px' : '12.5px',
            fontWeight: compact ? 400 : 700,
            whiteSpace: 'nowrap',
          }}
        >
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
