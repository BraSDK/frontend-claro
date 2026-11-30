
import { RevoGrid } from '@revolist/react-datagrid';
import { Template, type ColumnDataSchemaModel } from '@revolist/react-datagrid';
import type { ColumnRegular, ColumnTemplateProp } from '@revolist/react-datagrid';
import { Edit2, ImageIcon, Images, Inbox, Trash2, FileText, Pencil} from 'lucide-react';
import { EstadoMapeado, MAPEO_ESTADOS } from '../ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { MAX_TRABAJO_REALIZADO, type EdicionRapidaRequest, type EstadoClaro, type OrdenTrabajo } from '../../types/Ordenes';

import { renderToStaticMarkup } from 'react-dom/server';


interface Props {
    ordenes: OrdenTrabajo[];
    cargando?: boolean;
    nombreTecnico?: (doc: string) => string | null;
    onVerImagenes?: (orden: OrdenTrabajo) => void;
    onEliminar?: (orden: OrdenTrabajo) => void;
    onCambiarPago?: (orden: OrdenTrabajo, procede: boolean) => void;   // checkbox "Procede pago" (almacén)
}

const opcionesEstado = Object.entries(MAPEO_ESTADOS.campo).map(([valor, info]) => ({ valor, etiqueta: info.label }));
// ===== 1. Constantes de la grilla =====
const ALTO_FILA = 37;      // --fc-row-h
const FILAS_MINIMAS = 10;
// ===== 2. Contantes icono react - usaremos una funcion de react que convierte componentes react a statico
const ICONO_EDITAR = renderToStaticMarkup(<Pencil size={17} strokeWidth={1.75}/>);
const ICONO_ELIMINAR =  renderToStaticMarkup(<Trash2 size={17} strokeWidth={1.75}/>);
const ICONO_IMAGEN =  renderToStaticMarkup(<ImageIcon size={16} strokeWidth={1.7}/>)
const BASE = 'inline-flex h-5 items-center whitespace-nowrap rounded-badge px-2 text-[13px]  leading-5 text-white';
const COLOR_ESTADO : Record<string,string>= {
    'Completado':"bg-success",
    'En progreso':"bg-warning",
    'No completado':"bg-danger"
} 

// columna normal + qué roles la ven (sin "roles" = todos)
type ColumnaConRol = ColumnRegular & { roles?: string[] };

const COLOR_VALIDACION_FOTOS : Record<string,string> = {
    'sin validacion':"bg-muted",
    'correcto':"bg-success",
    'observado':"bg-warning"
}
const celdaArchivo = ({ model, onVer }:ColumnDataSchemaModel & { onVer?: (o: OrdenTrabajo) => void } ) => {
        const orden = model as OrdenTrabajo & { cantArchivos: number };
        return(
        <button
            type="button"
            onClick={() => onVer?.(orden)}
            disabled={orden.cantArchivos === 0}
            className="inline-flex items-center gap-1.5 text-gray-600 hover:text-red-600 disabled:opacity-40"
            title="Ver imágenes"
        >
            
            <span>{orden.cantArchivos}</span>
        </button>
    );  
}






export const OrdenesTable = ({ ordenes, nombreTecnico, onVerImagenes, onCambiarPago }: Props) => {   // nombreTecnico = nombreDe de useTecnicos (lo pasa OrdenesPage)
    const { rol } = useAuth();
    const filas = ordenes.map(o => ({
        ...o,
        cantArchivos: o.archivos?.length ?? 0,
        estado: MAPEO_ESTADOS.campo[o.estadoCampo]?.label,
        tecnico: nombreTecnico?.(o.docTecnico) ?? o.docTecnico, 
        validacion: MAPEO_ESTADOS.validacion[o.estadoAlmacen]?.label,
        // NUEVO: nombre del técnico cruzando docTecnico ↔ documentoIdentidad; si no lo encuentra, muestra el documento
    }));
    const filasOrdenadas = [...filas].sort( (a,b) => a.ordenTrabajoId - b.ordenTrabajoId);
    const todasLasColumnas : ColumnaConRol[] = [
        //prop => propiedad de la columna, name => nombre de la columna,size: tamaño de la columna.
        { prop: 'ordenTrabajoId', name: 'Orden_ID', size: 120, readonly:true ,roles:['ADMIN','ALMACEN']},
        { prop: 'sot', name: 'SOT', size: 120 , pin:'colPinStart'},
        { prop: 'docTecnico', name: 'Doc. técnico', size: 140},
        { prop: 'tecnico', name: 'Técnico', size: 240, readonly: true },   // NUEVO: lee el campo 'tecnico' armado en filas; readonly porque es un dato calculado, no editable
        { prop: 'trabajoRealizado', name: 'Trabajo realizado', size: 320 },
        { prop: 'estadoCampo', name: 'Estado Campo', size: 140,readonly:true, cellTemplate: (h,props) => h('span', { class: `${BASE} ${COLOR_ESTADO[props.model.estado] ?? 'bg-gray-400'}` },props.model.estado)},
        { prop: 'cantArchivos', name: 'Archivos', size: 140 , cellTemplate: (h, props) => h('button', {class: 'inline-flex items-center gap-1.5 text-gray-600 hover:text-red-600 disabled:opacity-40',
            disabled: props.model.cantArchivos === 0,
            onClick: () => onVerImagenes?.(props.model as OrdenTrabajo),
            innerHTML: ICONO_IMAGEN
        }, props.model.cantArchivos)},
        { prop: 'validacion', name: 'Validacion', size:140, cellTemplate: (h,props)=> h('span',{ class: `${BASE} ${COLOR_VALIDACION_FOTOS[props.model.validacion] ?? 'bg-gray-400'}`},props.model.validacion),readonly:true},
        // Solo almacén: marca si la SOT procede a pago. Se guarda al instante (PATCH aprobar-sot).
        {
            prop: 'procedePago', name: 'Procede pago', size: 120, readonly: true, roles: ['ALMACEN','ADMIN'],
            cellTemplate: (h, props) => h('input', {
                type: 'checkbox',
                class: 'h-4 w-4 cursor-pointer accent-emerald-600',
                checked: props.model.procedePago === true,
                title: props.model.procedePago ? 'Procede pago' : 'No procede pago',
                onChange: (e: Event) => onCambiarPago?.(props.model as OrdenTrabajo, (e.target as HTMLInputElement).checked),
            }),
        },
        {
            prop: 'procedePago', name: 'PROCEDE PAGO', size: 160, readonly: true, roles: ['TECNICO','ADMIN'],
            cellTemplate: (h, props) => h('span', {
                
                class: `${BASE} ${props.model.procedePago ? 'bg-green-400' : 'bg-red-400'}`},props.model.procedePago ? 'Procede pago' : 'No procede pago'),
        },
        {prop: 'ordenTrabajoId', name:'Acciones', size: 120,readonly: true, cellTemplate: (h,props)=> h("div",{class: 'flex h-full items-center justify-center gap-1'},
        [   h("button",{
                type: 'button',
                title: 'Editar',
                class: 'rounded p-1 text-label hover:bg-hover',
                innerHTML: ICONO_EDITAR,
                onClick: () => "onEditar?.(props.model as OrdenTrabajo)",
            }),
            h("button",{
                type: 'button',
                title:'Eliminar',
                class: 'rounded p-1 text-label hover:bg-hover',
                innerHTML: ICONO_ELIMINAR,
                onclick: () => console.log(""),
            })
        ]
        )}
    ];

    // cada rol ve solo sus columnas (en el back, aprobar-sot también exige ADMIN o ALMACEN)
    const columnas = todasLasColumnas.filter((c) => !c.roles || (rol ? c.roles.includes(rol) : false));

   
    return (
        <div style={{ height: 320 }}>
            <RevoGrid source={filasOrdenadas} columns={columnas} stretch={true} />
        </div>
    );
};