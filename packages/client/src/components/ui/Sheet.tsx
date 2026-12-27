import { useLayoutEffect, useRef, type ReactNode } from 'react'
import Glyph from './Glyph'

/** The browser owns focus containment, Escape and restore-to-trigger. */
export default function Sheet({title,children,onClose}: {title:string;children:ReactNode;onClose:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null)
  const backdrop = useRef(false)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="oz-sheet" aria-label={title}
    onCancel={e=>{e.preventDefault();onClose()}}
    onPointerDown={e=>{backdrop.current=e.target===ref.current}}
    onClick={e=>{if(backdrop.current && e.target===ref.current)onClose()}}>
    <div><header><h2>{title}</h2><button className="oz-icon" aria-label="关闭" onClick={onClose}><Glyph name="close"/></button></header>
    {children}</div>
  </dialog>
}
