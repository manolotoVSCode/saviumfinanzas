export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      activo_kilometrajes: {
        Row: {
          activo_id: string
          created_at: string
          fecha: string
          id: string
          km: number
          km_anual: number | null
          user_id: string
        }
        Insert: {
          activo_id: string
          created_at?: string
          fecha: string
          id?: string
          km: number
          km_anual?: number | null
          user_id: string
        }
        Update: {
          activo_id?: string
          created_at?: string
          fecha?: string
          id?: string
          km?: number
          km_anual?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activo_kilometrajes_activo_id_user_id_fkey"
            columns: ["activo_id", "user_id"]
            isOneToOne: false
            referencedRelation: "activos"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      activo_reglas: {
        Row: {
          activo_id: string
          categoria_id: string
          created_at: string
          id: string
          sentido: string
          texto: string | null
          user_id: string
        }
        Insert: {
          activo_id: string
          categoria_id: string
          created_at?: string
          id?: string
          sentido: string
          texto?: string | null
          user_id: string
        }
        Update: {
          activo_id?: string
          categoria_id?: string
          created_at?: string
          id?: string
          sentido?: string
          texto?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activo_reglas_activo_id_user_id_fkey"
            columns: ["activo_id", "user_id"]
            isOneToOne: false
            referencedRelation: "activos"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "activo_reglas_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      activos: {
        Row: {
          archivado: boolean
          aseguradora: string | null
          beneficiarios: string | null
          como_reclamar: string | null
          created_at: string
          cuenta_id: string | null
          cuenta_predial: string | null
          descripcion: string | null
          donde_documentos: string | null
          entidad: string | null
          id: string
          nombre: string
          notas: string | null
          numero_serie: string | null
          placa: string | null
          poliza: string | null
          poliza_hasta: string | null
          suma_asegurada: number | null
          suma_divisa: string
          tipo: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archivado?: boolean
          aseguradora?: string | null
          beneficiarios?: string | null
          como_reclamar?: string | null
          created_at?: string
          cuenta_id?: string | null
          cuenta_predial?: string | null
          descripcion?: string | null
          donde_documentos?: string | null
          entidad?: string | null
          id?: string
          nombre: string
          notas?: string | null
          numero_serie?: string | null
          placa?: string | null
          poliza?: string | null
          poliza_hasta?: string | null
          suma_asegurada?: number | null
          suma_divisa?: string
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archivado?: boolean
          aseguradora?: string | null
          beneficiarios?: string | null
          como_reclamar?: string | null
          created_at?: string
          cuenta_id?: string | null
          cuenta_predial?: string | null
          descripcion?: string | null
          donde_documentos?: string | null
          entidad?: string | null
          id?: string
          nombre?: string
          notas?: string | null
          numero_serie?: string | null
          placa?: string | null
          poliza?: string | null
          poliza_hasta?: string | null
          suma_asegurada?: number | null
          suma_divisa?: string
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activos_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
        ]
      }
      alert_dismissals: {
        Row: {
          alert_key: string
          dismissed_at: string
          id: string
          user_id: string
        }
        Insert: {
          alert_key: string
          dismissed_at?: string
          id?: string
          user_id: string
        }
        Update: {
          alert_key?: string
          dismissed_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      alertas_cripto: {
        Row: {
          nivel_abajo: number | null
          created_at: string
          id: string
          simbolo: string
          nivel_arriba: number | null
          user_id: string
        }
        Insert: {
          nivel_abajo?: number | null
          created_at?: string
          id?: string
          simbolo: string
          nivel_arriba?: number | null
          user_id: string
        }
        Update: {
          nivel_abajo?: number | null
          created_at?: string
          id?: string
          simbolo?: string
          nivel_arriba?: number | null
          user_id?: string
        }
        Relationships: []
      }
      anuales_inactivos: {
        Row: {
          created_at: string
          grupo_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          grupo_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          grupo_id?: string
          user_id?: string
        }
        Relationships: []
      }
      categorias: {
        Row: {
          archivada: boolean
          categoria: string
          created_at: string
          frecuencia_seguimiento: string | null
          id: string
          seguimiento_pago: boolean
          subcategoria: string
          tipo: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          archivada?: boolean
          categoria: string
          created_at?: string
          frecuencia_seguimiento?: string | null
          id?: string
          seguimiento_pago?: boolean
          subcategoria: string
          tipo?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          archivada?: boolean
          categoria?: string
          created_at?: string
          frecuencia_seguimiento?: string | null
          id?: string
          seguimiento_pago?: boolean
          subcategoria?: string
          tipo?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      checklist_items: {
        Row: {
          completada: boolean
          completada_at: string | null
          created_at: string
          fecha: string | null
          id: string
          repetir: string | null
          texto: string
          transaccion_id: string | null
          user_id: string
        }
        Insert: {
          completada?: boolean
          completada_at?: string | null
          created_at?: string
          fecha?: string | null
          id?: string
          repetir?: string | null
          texto: string
          transaccion_id?: string | null
          user_id: string
        }
        Update: {
          completada?: boolean
          completada_at?: string | null
          created_at?: string
          fecha?: string | null
          id?: string
          repetir?: string | null
          texto?: string
          transaccion_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_items_transaccion_id_fkey"
            columns: ["transaccion_id"]
            isOneToOne: false
            referencedRelation: "transacciones"
            referencedColumns: ["id"]
          },
        ]
      }
      classification_rules: {
        Row: {
          active: boolean
          amount_max: number | null
          amount_min: number | null
          category_id: string
          created_at: string
          cuenta_id: string | null
          id: string
          keyword: string
          match_type: string
          name: string | null
          priority: number
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          amount_max?: number | null
          amount_min?: number | null
          category_id: string
          created_at?: string
          cuenta_id?: string | null
          id?: string
          keyword: string
          match_type?: string
          name?: string | null
          priority?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          amount_max?: number | null
          amount_min?: number | null
          category_id?: string
          created_at?: string
          cuenta_id?: string | null
          id?: string
          keyword?: string
          match_type?: string
          name?: string | null
          priority?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classification_rules_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classification_rules_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
        ]
      }
      criptomonedas: {
        Row: {
          cantidad: number
          created_at: string
          divisa_compra: string
          fecha_compra: string
          id: string
          nombre: string
          notas: string | null
          precio_compra: number
          simbolo: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cantidad?: number
          created_at?: string
          divisa_compra?: string
          fecha_compra: string
          id?: string
          nombre: string
          notas?: string | null
          precio_compra?: number
          simbolo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cantidad?: number
          created_at?: string
          divisa_compra?: string
          fecha_compra?: string
          id?: string
          nombre?: string
          notas?: string | null
          precio_compra?: number
          simbolo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cuentas: {
        Row: {
          archivada: boolean
          banco: string | null
          clabe: string | null
          iban: string | null
          numero_cuenta: string | null
          pais: string | null
          routing: string | null
          swift: string | null
          created_at: string
          divisa: string
          fecha_inicio: string | null
          id: string
          modalidad: string | null
          nombre: string
          rendimiento_bruto: number | null
          rendimiento_mensual: number | null
          rendimiento_neto: number | null
          saldo_inicial: number
          tipo: string
          tipo_inversion: string | null
          ultimo_pago: string | null
          updated_at: string
          user_id: string
          valor_mercado: number | null
          vendida: boolean
        }
        Insert: {
          archivada?: boolean
          banco?: string | null
          clabe?: string | null
          iban?: string | null
          numero_cuenta?: string | null
          pais?: string | null
          routing?: string | null
          swift?: string | null
          created_at?: string
          divisa?: string
          fecha_inicio?: string | null
          id?: string
          modalidad?: string | null
          nombre: string
          rendimiento_bruto?: number | null
          rendimiento_mensual?: number | null
          rendimiento_neto?: number | null
          saldo_inicial?: number
          tipo: string
          tipo_inversion?: string | null
          ultimo_pago?: string | null
          updated_at?: string
          user_id: string
          valor_mercado?: number | null
          vendida?: boolean
        }
        Update: {
          archivada?: boolean
          banco?: string | null
          clabe?: string | null
          iban?: string | null
          numero_cuenta?: string | null
          pais?: string | null
          routing?: string | null
          swift?: string | null
          created_at?: string
          divisa?: string
          fecha_inicio?: string | null
          id?: string
          modalidad?: string | null
          nombre?: string
          rendimiento_bruto?: number | null
          rendimiento_mensual?: number | null
          rendimiento_neto?: number | null
          saldo_inicial?: number
          tipo?: string
          tipo_inversion?: string | null
          ultimo_pago?: string | null
          updated_at?: string
          user_id?: string
          valor_mercado?: number | null
          vendida?: boolean
        }
        Relationships: []
      }
      codigos_emergencia: {
        Row: {
          actualizado: string
          hash: string
          user_id: string
        }
        Insert: {
          actualizado?: string
          hash: string
          user_id: string
        }
        Update: {
          actualizado?: string
          hash?: string
          user_id?: string
        }
        Relationships: []
      }
      contactos_alerta: {
        Row: {
          created_at: string
          email: string
          id: string
          nombre: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          nombre?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          nombre?: string | null
          user_id?: string
        }
        Relationships: []
      }
      informacion_familia: {
        Row: {
          contenido: Json
          revisado_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          contenido?: Json
          revisado_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          contenido?: Json
          revisado_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      inversiones: {
        Row: {
          activa: boolean
          beneficio_estimado: number | null
          created_at: string
          cuenta_id: string | null
          fecha_inicio: string
          fecha_vencimiento: string | null
          id: string
          modalidad: string
          modalidad_pago: string | null
          moneda: string
          monto_invertido: number
          nombre: string
          notas: string | null
          rendimiento_bruto: number | null
          rendimiento_neto: number | null
          tasa_anual: number | null
          tipo: string
          tipo_id: string | null
          ultimo_pago: string | null
          updated_at: string
          user_id: string
          valor_actual: number
        }
        Insert: {
          activa?: boolean
          beneficio_estimado?: number | null
          created_at?: string
          cuenta_id?: string | null
          fecha_inicio: string
          fecha_vencimiento?: string | null
          id?: string
          modalidad: string
          modalidad_pago?: string | null
          moneda?: string
          monto_invertido?: number
          nombre: string
          notas?: string | null
          rendimiento_bruto?: number | null
          rendimiento_neto?: number | null
          tasa_anual?: number | null
          tipo: string
          tipo_id?: string | null
          ultimo_pago?: string | null
          updated_at?: string
          user_id: string
          valor_actual?: number
        }
        Update: {
          activa?: boolean
          beneficio_estimado?: number | null
          created_at?: string
          cuenta_id?: string | null
          fecha_inicio?: string
          fecha_vencimiento?: string | null
          id?: string
          modalidad?: string
          modalidad_pago?: string | null
          moneda?: string
          monto_invertido?: number
          nombre?: string
          notas?: string | null
          rendimiento_bruto?: number | null
          rendimiento_neto?: number | null
          tasa_anual?: number | null
          tipo?: string
          tipo_id?: string | null
          ultimo_pago?: string | null
          updated_at?: string
          user_id?: string
          valor_actual?: number
        }
        Relationships: [
          {
            foreignKeyName: "inversiones_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inversiones_tipo_id_fkey"
            columns: ["tipo_id"]
            isOneToOne: false
            referencedRelation: "investment_types"
            referencedColumns: ["id"]
          },
        ]
      }
      investment_payouts: {
        Row: {
          created_at: string
          divisa: string
          fecha: string
          id: string
          inversion_id: string
          monto: number
          notas: string | null
          reinvertido: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          divisa?: string
          fecha: string
          id?: string
          inversion_id: string
          monto?: number
          notas?: string | null
          reinvertido?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          divisa?: string
          fecha?: string
          id?: string
          inversion_id?: string
          monto?: number
          notas?: string | null
          reinvertido?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investment_payouts_inversion_id_fkey"
            columns: ["inversion_id"]
            isOneToOne: false
            referencedRelation: "inversiones"
            referencedColumns: ["id"]
          },
        ]
      }
      investment_types: {
        Row: {
          active: boolean
          color: string | null
          comportamiento: string
          created_at: string
          id: string
          nombre: string
          orden: number
          permite_reinversion: boolean
          requiere_vencimiento: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          color?: string | null
          comportamiento?: string
          created_at?: string
          id?: string
          nombre: string
          orden?: number
          permite_reinversion?: boolean
          requiere_vencimiento?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          color?: string | null
          comportamiento?: string
          created_at?: string
          id?: string
          nombre?: string
          orden?: number
          permite_reinversion?: boolean
          requiere_vencimiento?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      investment_valuations: {
        Row: {
          aportacion: number
          created_at: string
          fecha: string
          id: string
          inversion_id: string
          notas: string | null
          retiro: number
          updated_at: string
          user_id: string
          valor: number
        }
        Insert: {
          aportacion?: number
          created_at?: string
          fecha: string
          id?: string
          inversion_id: string
          notas?: string | null
          retiro?: number
          updated_at?: string
          user_id: string
          valor?: number
        }
        Update: {
          aportacion?: number
          created_at?: string
          fecha?: string
          id?: string
          inversion_id?: string
          notas?: string | null
          retiro?: number
          updated_at?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "investment_valuations_inversion_id_fkey"
            columns: ["inversion_id"]
            isOneToOne: false
            referencedRelation: "inversiones"
            referencedColumns: ["id"]
          },
        ]
      }
      keepalive_pings: {
        Row: {
          id: string
          pinged_at: string
        }
        Insert: {
          id?: string
          pinged_at?: string
        }
        Update: {
          id?: string
          pinged_at?: string
        }
        Relationships: []
      }
      lectores: {
        Row: {
          created_at: string
          lector_id: string
          propietario_id: string
        }
        Insert: {
          created_at?: string
          lector_id: string
          propietario_id: string
        }
        Update: {
          created_at?: string
          lector_id?: string
          propietario_id?: string
        }
        Relationships: []
      }
      payment_skips: {
        Row: {
          categoria_id: string
          created_at: string
          id: string
          month: number
          razon: string | null
          updated_at: string
          user_id: string
          year: number
        }
        Insert: {
          categoria_id: string
          created_at?: string
          id?: string
          month: number
          razon?: string | null
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          categoria_id?: string
          created_at?: string
          id?: string
          month?: number
          razon?: string | null
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "payment_skips_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          apellidos: string
          created_at: string
          divisa_preferida: string
          edad: number | null
          id: string
          nombre: string
          updated_at: string
          user_id: string
        }
        Insert: {
          apellidos: string
          created_at?: string
          divisa_preferida?: string
          edad?: number | null
          id?: string
          nombre: string
          updated_at?: string
          user_id: string
        }
        Update: {
          apellidos?: string
          created_at?: string
          divisa_preferida?: string
          edad?: number | null
          id?: string
          nombre?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      provisiones_cxp: {
        Row: {
          concepto: string
          created_at: string
          divisa: string
          estado: string
          fecha: string
          fecha_pago: string | null
          frecuencia: string
          id: string
          monto: number
          notas: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          concepto: string
          created_at?: string
          divisa?: string
          estado?: string
          fecha: string
          fecha_pago?: string | null
          frecuencia?: string
          id?: string
          monto: number
          notas?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          concepto?: string
          created_at?: string
          divisa?: string
          estado?: string
          fecha?: string
          fecha_pago?: string | null
          frecuencia?: string
          id?: string
          monto?: number
          notas?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscription_services: {
        Row: {
          active: boolean
          aliases: string[]
          canon_key: string | null
          created_at: string
          frecuencia: string
          frecuencia_manual: boolean
          id: string
          numero_pagos: number
          original_comments: string[]
          proximo_pago: string
          service_name: string
          tipo_servicio: string
          ultimo_pago_fecha: string
          ultimo_pago_monto: number
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          aliases?: string[]
          canon_key?: string | null
          created_at?: string
          frecuencia: string
          frecuencia_manual?: boolean
          id?: string
          numero_pagos?: number
          original_comments?: string[]
          proximo_pago: string
          service_name: string
          tipo_servicio: string
          ultimo_pago_fecha: string
          ultimo_pago_monto: number
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          aliases?: string[]
          canon_key?: string | null
          created_at?: string
          frecuencia?: string
          frecuencia_manual?: boolean
          id?: string
          numero_pagos?: number
          original_comments?: string[]
          proximo_pago?: string
          service_name?: string
          tipo_servicio?: string
          ultimo_pago_fecha?: string
          ultimo_pago_monto?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transacciones: {
        Row: {
          comentario: string
          created_at: string
          csv_id: string | null
          cuenta_id: string
          divisa: string
          fecha: string
          gasto: number
          id: string
          ingreso: number
          subcategoria_id: string
          tarjetahabiente: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          comentario: string
          created_at?: string
          csv_id?: string | null
          cuenta_id: string
          divisa?: string
          fecha: string
          gasto?: number
          id?: string
          ingreso?: number
          subcategoria_id: string
          tarjetahabiente?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          comentario?: string
          created_at?: string
          csv_id?: string | null
          cuenta_id?: string
          divisa?: string
          fecha?: string
          gasto?: number
          id?: string
          ingreso?: number
          subcategoria_id?: string
          tarjetahabiente?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transacciones_cuenta_id_fkey"
            columns: ["cuenta_id"]
            isOneToOne: false
            referencedRelation: "cuentas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transacciones_subcategoria_id_fkey"
            columns: ["subcategoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_pendings: {
        Row: {
          concepto: string
          created_at: string
          divisa: string
          estado: Database["public"]["Enums"]["pending_estado"]
          fecha_cobro: string | null
          fecha_esperada: string | null
          id: string
          monto_cobrado: number
          monto_esperado: number
          notas: string | null
          tipo: Database["public"]["Enums"]["pending_tipo"]
          transaccion_cobro_id: string | null
          transaccion_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          concepto: string
          created_at?: string
          divisa?: string
          estado?: Database["public"]["Enums"]["pending_estado"]
          fecha_cobro?: string | null
          fecha_esperada?: string | null
          id?: string
          monto_cobrado?: number
          monto_esperado: number
          notas?: string | null
          tipo: Database["public"]["Enums"]["pending_tipo"]
          transaccion_cobro_id?: string | null
          transaccion_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          concepto?: string
          created_at?: string
          divisa?: string
          estado?: Database["public"]["Enums"]["pending_estado"]
          fecha_cobro?: string | null
          fecha_esperada?: string | null
          id?: string
          monto_cobrado?: number
          monto_esperado?: number
          notas?: string | null
          tipo?: Database["public"]["Enums"]["pending_tipo"]
          transaccion_cobro_id?: string | null
          transaccion_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_pendings_transaccion_cobro_id_fkey"
            columns: ["transaccion_cobro_id"]
            isOneToOne: false
            referencedRelation: "transacciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_pendings_transaccion_id_fkey"
            columns: ["transaccion_id"]
            isOneToOne: false
            referencedRelation: "transacciones"
            referencedColumns: ["id"]
          },
        ]
      }
      vencimiento_decisiones: {
        Row: {
          created_at: string
          fecha_real: string | null
          id: string
          ocurrencia: string
          tipo: string
          transaccion_id: string | null
          user_id: string
          vencimiento_id: string
        }
        Insert: {
          created_at?: string
          fecha_real?: string | null
          id?: string
          ocurrencia: string
          tipo: string
          transaccion_id?: string | null
          user_id: string
          vencimiento_id: string
        }
        Update: {
          created_at?: string
          fecha_real?: string | null
          id?: string
          ocurrencia?: string
          tipo?: string
          transaccion_id?: string | null
          user_id?: string
          vencimiento_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vencimiento_decisiones_transaccion_id_fkey"
            columns: ["transaccion_id"]
            isOneToOne: false
            referencedRelation: "transacciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vencimiento_decisiones_vencimiento_id_user_id_fkey"
            columns: ["vencimiento_id", "user_id"]
            isOneToOne: false
            referencedRelation: "vencimientos"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      vencimientos: {
        Row: {
          activa: boolean
          activo_id: string | null
          ancla: string
          archivado: boolean
          avisos: number[]
          cada_km: number | null
          cada_meses: number | null
          categoria_ids: string[]
          cita: string | null
          clase: string
          concepto: string
          created_at: string
          divisa: string
          enlace: string | null
          fecha: string
          id: string
          importe: number | null
          importe_de: string | null
          pronto_pago: string | null
          pronto_pago_de: string | null
          sumar_texto: string | null
          proveedor: string | null
          texto: string | null
          tipo: string
          ultimo_km: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          activa?: boolean
          activo_id?: string | null
          ancla?: string
          archivado?: boolean
          avisos?: number[]
          cada_km?: number | null
          cada_meses?: number | null
          categoria_ids?: string[]
          cita?: string | null
          clase: string
          concepto: string
          created_at?: string
          divisa?: string
          enlace?: string | null
          fecha: string
          id?: string
          importe?: number | null
          importe_de?: string | null
          pronto_pago?: string | null
          pronto_pago_de?: string | null
          sumar_texto?: string | null
          proveedor?: string | null
          texto?: string | null
          tipo: string
          ultimo_km?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activa?: boolean
          activo_id?: string | null
          ancla?: string
          archivado?: boolean
          avisos?: number[]
          cada_km?: number | null
          cada_meses?: number | null
          categoria_ids?: string[]
          cita?: string | null
          clase?: string
          concepto?: string
          created_at?: string
          divisa?: string
          enlace?: string | null
          fecha?: string
          id?: string
          importe?: number | null
          importe_de?: string | null
          pronto_pago?: string | null
          pronto_pago_de?: string | null
          sumar_texto?: string | null
          proveedor?: string | null
          texto?: string | null
          tipo?: string
          ultimo_km?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vencimientos_activo_id_user_id_fkey"
            columns: ["activo_id", "user_id"]
            isOneToOne: false
            referencedRelation: "activos"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
    }
    Views: {
      patrimonio_por_divisa: {
        Row: {
          clase: string
          divisa: string
          importe: number
          rubro: string
          user_id: string
        }
        Relationships: []
      }
      saldos_cuentas: {
        Row: {
          archivada: boolean | null
          banco: string | null
          clabe: string | null
          iban: string | null
          numero_cuenta: string | null
          pais: string | null
          routing: string | null
          swift: string | null
          capital_neto: number
          created_at: string
          divisa: string
          fecha_inicio: string | null
          id: string
          modalidad: string | null
          nombre: string
          rendimiento_bruto: number | null
          rendimiento_mensual: number | null
          rendimiento_neto: number | null
          saldo_actual: number
          saldo_inicial: number
          tipo: string
          tipo_inversion: string | null
          ultimo_pago: string | null
          updated_at: string
          user_id: string
          valor_mercado: number | null
          vendida: boolean
        }
        Relationships: []
      }
    }
    Functions: {
      create_default_classification_rules: {
        Args: { target_user_id: string }
        Returns: undefined
      }
      create_default_investment_types: {
        Args: { target_user_id: string }
        Returns: undefined
      }
      ensure_sin_asignar_category: {
        Args: { user_uuid: string }
        Returns: string
      }
    }
    Enums: {
      pending_estado: "pendiente" | "cobrado_parcial" | "cobrado" | "cancelado"
      pending_tipo: "reembolso_gasto" | "ingreso_esperado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      pending_estado: ["pendiente", "cobrado_parcial", "cobrado", "cancelado"],
      pending_tipo: ["reembolso_gasto", "ingreso_esperado"],
    },
  },
} as const
