
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "ceda": {
          Tables: {
            "ai_feature_flags": {
                  Row: {
                    "enabled": boolean,"key": string,"label": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"key": string,"label": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "enabled"?: boolean,"key"?: string,"label"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_feature_flags_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage_log": {
                  Row: {
                    "created_at": string,"feature": string,"id": number,"idea_id": string | null,"input_sha256": string | null,"input_tokens": number | null,"latency_ms": number | null,"model": string,"outcome": string,"output_tokens": number | null,"redactions": number,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"feature": string,"id"?: number,"idea_id"?: string | null,"input_sha256"?: string | null,"input_tokens"?: number | null,"latency_ms"?: number | null,"model": string,"outcome": string,"output_tokens"?: number | null,"redactions"?: number,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"feature"?: string,"id"?: number,"idea_id"?: string | null,"input_sha256"?: string | null,"input_tokens"?: number | null,"latency_ms"?: number | null,"model"?: string,"outcome"?: string,"output_tokens"?: number | null,"redactions"?: number,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_log_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_usage_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"app_settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"appeals": {
                  Row: {
                    "deadline_at": string,"decided_at": string | null,"decision_id": string,"grounds_text": string,"grounds_type": string,"id": string,"idea_id": string,"outcome": string | null,"outcome_reason": string | null,"requested_at": string,"requested_by": string,"reviewer_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "deadline_at": string,"decided_at"?: string | null,"decision_id": string,"grounds_text": string,"grounds_type": string,"id"?: string,"idea_id": string,"outcome"?: string | null,"outcome_reason"?: string | null,"requested_at"?: string,"requested_by": string,"reviewer_id"?: string | null
                  }
                  Update: {
                    "deadline_at"?: string,"decided_at"?: string | null,"decision_id"?: string,"grounds_text"?: string,"grounds_type"?: string,"id"?: string,"idea_id"?: string,"outcome"?: string | null,"outcome_reason"?: string | null,"requested_at"?: string,"requested_by"?: string,"reviewer_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "appeals_decision_id_fkey"
      columns: ["decision_id"]
isOneToOne: true
      referencedRelation: "decisions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appeals_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appeals_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appeals_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"assignments": {
                  Row: {
                    "assigned_by": string | null,"coi_declared_at": string | null,"coi_note": string | null,"coi_status": string,"created_at": string,"evaluator_id": string,"idea_id": string,"overall_comment": string | null,"submitted_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_by"?: string | null,"coi_declared_at"?: string | null,"coi_note"?: string | null,"coi_status"?: string,"created_at"?: string,"evaluator_id": string,"idea_id": string,"overall_comment"?: string | null,"submitted_at"?: string | null
                  }
                  Update: {
                    "assigned_by"?: string | null,"coi_declared_at"?: string | null,"coi_note"?: string | null,"coi_status"?: string,"created_at"?: string,"evaluator_id"?: string,"idea_id"?: string,"overall_comment"?: string | null,"submitted_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assignments_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_evaluator_id_fkey"
      columns: ["evaluator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assignments_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"assisted_consents": {
                  Row: {
                    "ai_consent": boolean,"branch_id": string | null,"captured_at": string,"citizen_email": string,"citizen_name": string,"claim_token_hash": string | null,"claimed_at": string | null,"claimed_by_user_id": string | null,"consent_text_version": string,"form_attachment_id": string | null,"id": string,"idea_id": string,"method": string,"officer_id": string,"otp_expires_at": string | null,"otp_hash": string | null,"otp_verified_at": string | null,"withdrawn_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_consent"?: boolean,"branch_id"?: string | null,"captured_at"?: string,"citizen_email": string,"citizen_name": string,"claim_token_hash"?: string | null,"claimed_at"?: string | null,"claimed_by_user_id"?: string | null,"consent_text_version": string,"form_attachment_id"?: string | null,"id"?: string,"idea_id": string,"method": string,"officer_id": string,"otp_expires_at"?: string | null,"otp_hash"?: string | null,"otp_verified_at"?: string | null,"withdrawn_at"?: string | null
                  }
                  Update: {
                    "ai_consent"?: boolean,"branch_id"?: string | null,"captured_at"?: string,"citizen_email"?: string,"citizen_name"?: string,"claim_token_hash"?: string | null,"claimed_at"?: string | null,"claimed_by_user_id"?: string | null,"consent_text_version"?: string,"form_attachment_id"?: string | null,"id"?: string,"idea_id"?: string,"method"?: string,"officer_id"?: string,"otp_expires_at"?: string | null,"otp_hash"?: string | null,"otp_verified_at"?: string | null,"withdrawn_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assisted_consents_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assisted_consents_claimed_by_user_id_fkey"
      columns: ["claimed_by_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assisted_consents_form_attachment_id_fkey"
      columns: ["form_attachment_id"]
isOneToOne: false
      referencedRelation: "attachments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assisted_consents_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: true
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assisted_consents_officer_id_fkey"
      columns: ["officer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "created_at": string,"filename": string,"id": string,"idea_id": string,"mime": string,"required_document_id": string | null,"scan_reason": string | null,"scan_status": string,"sha256": string | null,"size_bytes": number,"storage_path": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"filename": string,"id"?: string,"idea_id": string,"mime": string,"required_document_id"?: string | null,"scan_reason"?: string | null,"scan_status"?: string,"sha256"?: string | null,"size_bytes": number,"storage_path": string,"uploaded_by": string
                  }
                  Update: {
                    "created_at"?: string,"filename"?: string,"id"?: string,"idea_id"?: string,"mime"?: string,"required_document_id"?: string | null,"scan_reason"?: string | null,"scan_status"?: string,"sha256"?: string | null,"size_bytes"?: number,"storage_path"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_required_document_id_fkey"
      columns: ["required_document_id"]
isOneToOne: false
      referencedRelation: "required_documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"at": string,"id": number,"idea_id": string | null,"new_data": Json | null,"old_data": Json | null,"row_id": string | null,"table_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"at"?: string,"id"?: number,"idea_id"?: string | null,"new_data"?: Json | null,"old_data"?: Json | null,"row_id"?: string | null,"table_name"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"at"?: string,"id"?: number,"idea_id"?: string | null,"new_data"?: Json | null,"old_data"?: Json | null,"row_id"?: string | null,"table_name"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"branches": {
                  Row: {
                    "id": string,"is_sample": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_sample"?: boolean,"name": string
                  }
                  Update: {
                    "id"?: string,"is_sample"?: boolean,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"business_hours": {
                  Row: {
                    "closes": string | null,"dow": number,"opens": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "closes"?: string | null,"dow": number,"opens"?: string | null
                  }
                  Update: {
                    "closes"?: string | null,"dow"?: number,"opens"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"ceda_products": {
                  Row: {
                    "description": string,"key": string,"name": string,"size_band_max": number | null,"size_band_min": number | null,"source_url": string,"verified_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"key": string,"name": string,"size_band_max"?: number | null,"size_band_min"?: number | null,"source_url": string,"verified_on": string
                  }
                  Update: {
                    "description"?: string,"key"?: string,"name"?: string,"size_band_max"?: number | null,"size_band_min"?: number | null,"source_url"?: string,"verified_on"?: string
                  }
                  Relationships: [
                    
                  ]
                },"challenges": {
                  Row: {
                    "closes_at": string,"created_at": string,"criteria_weights": Json | null,"id": string,"opens_at": string,"owner_department_id": string | null,"priority_link": string | null,"problem": string,"status": string,"success_measure": string | null,"title": string,"track_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closes_at": string,"created_at"?: string,"criteria_weights"?: Json | null,"id"?: string,"opens_at"?: string,"owner_department_id"?: string | null,"priority_link"?: string | null,"problem": string,"status"?: string,"success_measure"?: string | null,"title": string,"track_key": string
                  }
                  Update: {
                    "closes_at"?: string,"created_at"?: string,"criteria_weights"?: Json | null,"id"?: string,"opens_at"?: string,"owner_department_id"?: string | null,"priority_link"?: string | null,"problem"?: string,"status"?: string,"success_measure"?: string | null,"title"?: string,"track_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenges_owner_department_id_fkey"
      columns: ["owner_department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "challenges_track_key_fkey"
      columns: ["track_key"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["key"]
    }
                  ]
                },"chat_agents": {
                  Row: {
                    "is_online": boolean,"last_seen_at": string | null,"max_concurrent": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_online"?: boolean,"last_seen_at"?: string | null,"max_concurrent"?: number,"user_id": string
                  }
                  Update: {
                    "is_online"?: boolean,"last_seen_at"?: string | null,"max_concurrent"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_agents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_messages": {
                  Row: {
                    "body": string,"conversation_id": string,"created_at": string,"id": string,"sender_id": string | null,"sender_kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"conversation_id": string,"created_at"?: string,"id"?: string,"sender_id"?: string | null,"sender_kind": string
                  }
                  Update: {
                    "body"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"sender_id"?: string | null,"sender_kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"cms_pages": {
                  Row: {
                    "body_md": string,"published": boolean,"slug": string,"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body_md"?: string,"published"?: boolean,"slug": string,"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "body_md"?: string,"published"?: boolean,"slug"?: string,"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cms_pages_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"consents": {
                  Row: {
                    "created_at": string,"granted": boolean,"id": string,"purpose": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"granted": boolean,"id"?: string,"purpose": string,"user_id": string,"version": string
                  }
                  Update: {
                    "created_at"?: string,"granted"?: boolean,"id"?: string,"purpose"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "accepted_at": string | null,"agent_id": string | null,"closed_at": string | null,"id": string,"opened_at": string,"rating": number | null,"status": string,"ticket_email": string | null,"ticket_message": string | null,"topic": string,"visitor_id": string,"visitor_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"agent_id"?: string | null,"closed_at"?: string | null,"id"?: string,"opened_at"?: string,"rating"?: number | null,"status"?: string,"ticket_email"?: string | null,"ticket_message"?: string | null,"topic"?: string,"visitor_id": string,"visitor_name"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"agent_id"?: string | null,"closed_at"?: string | null,"id"?: string,"opened_at"?: string,"rating"?: number | null,"status"?: string,"ticket_email"?: string | null,"ticket_message"?: string | null,"topic"?: string,"visitor_id"?: string,"visitor_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_agent_id_fkey"
      columns: ["agent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"criteria": {
                  Row: {
                    "active": boolean,"description": string,"key": string,"label": string,"position": number,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"description": string,"key": string,"label": string,"position": number,"weight": number
                  }
                  Update: {
                    "active"?: boolean,"description"?: string,"key"?: string,"label"?: string,"position"?: number,"weight"?: number
                  }
                  Relationships: [
                    
                  ]
                },"decision_reasons": {
                  Row: {
                    "decision_id": string,"reason_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "decision_id": string,"reason_code": string
                  }
                  Update: {
                    "decision_id"?: string,"reason_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "decision_reasons_decision_id_fkey"
      columns: ["decision_id"]
isOneToOne: false
      referencedRelation: "decisions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decision_reasons_reason_code_fkey"
      columns: ["reason_code"]
isOneToOne: false
      referencedRelation: "decline_reasons"
      referencedColumns: ["code"]
    }
                  ]
                },"decisions": {
                  Row: {
                    "created_at": string,"decided_by": string,"id": string,"idea_id": string,"outcome": string,"public_source": string | null,"rationale": string,"suggested_next_step": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_by": string,"id"?: string,"idea_id": string,"outcome": string,"public_source"?: string | null,"rationale": string,"suggested_next_step"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"decided_by"?: string,"id"?: string,"idea_id"?: string,"outcome"?: string,"public_source"?: string | null,"rationale"?: string,"suggested_next_step"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "decisions_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "decisions_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"decline_reasons": {
                  Row: {
                    "active": boolean,"code": string,"label": string,"needs_public_source": boolean,"suggested_next_step": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"label": string,"needs_public_source"?: boolean,"suggested_next_step": string
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"label"?: string,"needs_public_source"?: boolean,"suggested_next_step"?: string
                  }
                  Relationships: [
                    
                  ]
                },"demo_accounts": {
                  Row: {
                    "created_at": string,"note": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"note"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"note"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"departments": {
                  Row: {
                    "id": string,"is_sample": boolean,"name": string,"process_owner_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_sample"?: boolean,"name": string,"process_owner_id"?: string | null
                  }
                  Update: {
                    "id"?: string,"is_sample"?: boolean,"name"?: string,"process_owner_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_process_owner_fk"
      columns: ["process_owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"dsr_requests": {
                  Row: {
                    "closed_at": string | null,"created_at": string,"id": string,"kind": string,"note": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"note"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "closed_at"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"note"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dsr_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"email_outbox": {
                  Row: {
                    "attempts": number,"created_at": string,"id": number,"last_error": string | null,"payload": NonNullable<Json>,"sent_at": string | null,"status": string,"template": string,"to_email": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"id"?: number,"last_error"?: string | null,"payload"?: NonNullable<Json>,"sent_at"?: string | null,"status"?: string,"template": string,"to_email": string,"user_id"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"id"?: number,"last_error"?: string | null,"payload"?: NonNullable<Json>,"sent_at"?: string | null,"status"?: string,"template"?: string,"to_email"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_outbox_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"faqs": {
                  Row: {
                    "answer_md": string,"category": string,"id": string,"position": number,"published": boolean,"question": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer_md": string,"category"?: string,"id"?: string,"position"?: number,"published"?: boolean,"question": string
                  }
                  Update: {
                    "answer_md"?: string,"category"?: string,"id"?: string,"position"?: number,"published"?: boolean,"question"?: string
                  }
                  Relationships: [
                    
                  ]
                },"form_fields": {
                  Row: {
                    "active": boolean,"help": string | null,"id": string,"key": string,"kind": string,"label": string,"options": Json | null,"position": number,"required": boolean,"step": number,"track_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"help"?: string | null,"id"?: string,"key": string,"kind": string,"label": string,"options"?: Json | null,"position"?: number,"required"?: boolean,"step": number,"track_key": string
                  }
                  Update: {
                    "active"?: boolean,"help"?: string | null,"id"?: string,"key"?: string,"kind"?: string,"label"?: string,"options"?: Json | null,"position"?: number,"required"?: boolean,"step"?: number,"track_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "form_fields_track_key_fkey"
      columns: ["track_key"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["key"]
    }
                  ]
                },"holidays": {
                  Row: {
                    "confirmed": boolean,"day": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed"?: boolean,"day": string,"name": string
                  }
                  Update: {
                    "confirmed"?: boolean,"day"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"idea_ai_briefs": {
                  Row: {
                    "brief": NonNullable<Json>,"created_at": string,"idea_id": string,"model": string,"quotes_dropped": number,"version_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "brief": NonNullable<Json>,"created_at"?: string,"idea_id": string,"model": string,"quotes_dropped"?: number,"version_no": number
                  }
                  Update: {
                    "brief"?: NonNullable<Json>,"created_at"?: string,"idea_id"?: string,"model"?: string,"quotes_dropped"?: number,"version_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "idea_ai_briefs_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"idea_messages": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"from_ceda": boolean,"id": string,"idea_id": string,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"from_ceda": boolean,"id"?: string,"idea_id": string,"kind"?: string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"from_ceda"?: boolean,"id"?: string,"idea_id"?: string,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "idea_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "idea_messages_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"idea_receipts": {
                  Row: {
                    "canonical_payload": NonNullable<Json>,"id": string,"idea_id": string,"issued_at": string,"owner_id": string | null,"sha256": string,"version_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "canonical_payload": NonNullable<Json>,"id": string,"idea_id": string,"issued_at": string,"owner_id"?: string | null,"sha256": string,"version_no": number
                  }
                  Update: {
                    "canonical_payload"?: NonNullable<Json>,"id"?: string,"idea_id"?: string,"issued_at"?: string,"owner_id"?: string | null,"sha256"?: string,"version_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "idea_receipts_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "idea_receipts_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"idea_versions": {
                  Row: {
                    "answers": NonNullable<Json>,"created_at": string,"created_by": string | null,"facts": NonNullable<Json>,"idea_id": string,"summary": string,"title": string,"version_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "answers": NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"facts": NonNullable<Json>,"idea_id": string,"summary": string,"title": string,"version_no": number
                  }
                  Update: {
                    "answers"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"facts"?: NonNullable<Json>,"idea_id"?: string,"summary"?: string,"title"?: string,"version_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "idea_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "idea_versions_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"ideas": {
                  Row: {
                    "ai_opt_in": boolean,"answers": NonNullable<Json>,"award_consent": boolean,"business_stage": string | null,"challenge_id": string | null,"citizen_ownership_pct": number | null,"collateral_shortfall": boolean,"created_at": string,"current_version": number,"department_id": string | null,"funding_needed": number | null,"id": string,"info_loops": number,"is_assisted": boolean,"is_business": boolean | null,"owner_id": string | null,"published_award": boolean,"ref": string,"return_stage": string | null,"stage_entered_at": string,"stage_key": string,"submitted_at": string | null,"submitted_by": string,"summary": string,"title": string,"track_key": string,"updated_at": string,"wants_equity": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_opt_in"?: boolean,"answers"?: NonNullable<Json>,"award_consent"?: boolean,"business_stage"?: string | null,"challenge_id"?: string | null,"citizen_ownership_pct"?: number | null,"collateral_shortfall"?: boolean,"created_at"?: string,"current_version"?: number,"department_id"?: string | null,"funding_needed"?: number | null,"id"?: string,"info_loops"?: number,"is_assisted"?: boolean,"is_business"?: boolean | null,"owner_id"?: string | null,"published_award"?: boolean,"ref"?: string,"return_stage"?: string | null,"stage_entered_at"?: string,"stage_key"?: string,"submitted_at"?: string | null,"submitted_by": string,"summary"?: string,"title"?: string,"track_key": string,"updated_at"?: string,"wants_equity"?: boolean
                  }
                  Update: {
                    "ai_opt_in"?: boolean,"answers"?: NonNullable<Json>,"award_consent"?: boolean,"business_stage"?: string | null,"challenge_id"?: string | null,"citizen_ownership_pct"?: number | null,"collateral_shortfall"?: boolean,"created_at"?: string,"current_version"?: number,"department_id"?: string | null,"funding_needed"?: number | null,"id"?: string,"info_loops"?: number,"is_assisted"?: boolean,"is_business"?: boolean | null,"owner_id"?: string | null,"published_award"?: boolean,"ref"?: string,"return_stage"?: string | null,"stage_entered_at"?: string,"stage_key"?: string,"submitted_at"?: string | null,"submitted_by"?: string,"summary"?: string,"title"?: string,"track_key"?: string,"updated_at"?: string,"wants_equity"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "ideas_challenge_id_fkey"
      columns: ["challenge_id"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_return_stage_fkey"
      columns: ["return_stage"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "ideas_stage_key_fkey"
      columns: ["stage_key"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "ideas_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_track_key_fkey"
      columns: ["track_key"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["key"]
    }
                  ]
                },"impact_milestones": {
                  Row: {
                    "actual": number | null,"as_of": string,"baseline": number | null,"created_at": string,"id": string,"idea_id": string,"kpi_key": string,"note": string | null,"recorded_by": string,"target": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actual"?: number | null,"as_of"?: string,"baseline"?: number | null,"created_at"?: string,"id"?: string,"idea_id": string,"kpi_key": string,"note"?: string | null,"recorded_by": string,"target"?: number | null
                  }
                  Update: {
                    "actual"?: number | null,"as_of"?: string,"baseline"?: number | null,"created_at"?: string,"id"?: string,"idea_id"?: string,"kpi_key"?: string,"note"?: string | null,"recorded_by"?: string,"target"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "impact_milestones_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "impact_milestones_kpi_key_fkey"
      columns: ["kpi_key"]
isOneToOne: false
      referencedRelation: "kpis"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "impact_milestones_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"kpis": {
                  Row: {
                    "direction": string,"key": string,"label": string,"track_key": string,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "direction": string,"key": string,"label": string,"track_key": string,"unit": string
                  }
                  Update: {
                    "direction"?: string,"key"?: string,"label"?: string,"track_key"?: string,"unit"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "kpis_track_key_fkey"
      columns: ["track_key"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["key"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"idea_id": string | null,"kind": string,"link": string | null,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"idea_id"?: string | null,"kind": string,"link"?: string | null,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"idea_id"?: string | null,"kind"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"pathway_rules": {
                  Row: {
                    "active": boolean,"conditions": NonNullable<Json>,"explanation": string,"id": string,"kind": string,"priority": number,"route_key": string,"route_label": string,"track_key": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"conditions"?: NonNullable<Json>,"explanation": string,"id"?: string,"kind"?: string,"priority": number,"route_key": string,"route_label": string,"track_key"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"conditions"?: NonNullable<Json>,"explanation"?: string,"id"?: string,"kind"?: string,"priority"?: number,"route_key"?: string,"route_label"?: string,"track_key"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pathway_rules_track_key_fkey"
      columns: ["track_key"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["key"]
    }
                  ]
                },"pathways": {
                  Row: {
                    "confirmed_added": Json | null,"confirmed_at": string | null,"confirmed_by": string | null,"confirmed_label": string | null,"confirmed_route": string | null,"created_at": string,"explanations": NonNullable<Json>,"handoff_payload": Json | null,"handoff_status": string,"idea_id": string,"override_reason": string | null,"pilot_baseline": string | null,"pilot_branch_id": string | null,"pilot_start": string | null,"process_owner_id": string | null,"recommended_added": NonNullable<Json>,"recommended_label": string,"recommended_route": string,"rule_ids": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_added"?: Json | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"confirmed_label"?: string | null,"confirmed_route"?: string | null,"created_at"?: string,"explanations"?: NonNullable<Json>,"handoff_payload"?: Json | null,"handoff_status"?: string,"idea_id": string,"override_reason"?: string | null,"pilot_baseline"?: string | null,"pilot_branch_id"?: string | null,"pilot_start"?: string | null,"process_owner_id"?: string | null,"recommended_added"?: NonNullable<Json>,"recommended_label": string,"recommended_route": string,"rule_ids"?: (string)[]
                  }
                  Update: {
                    "confirmed_added"?: Json | null,"confirmed_at"?: string | null,"confirmed_by"?: string | null,"confirmed_label"?: string | null,"confirmed_route"?: string | null,"created_at"?: string,"explanations"?: NonNullable<Json>,"handoff_payload"?: Json | null,"handoff_status"?: string,"idea_id"?: string,"override_reason"?: string | null,"pilot_baseline"?: string | null,"pilot_branch_id"?: string | null,"pilot_start"?: string | null,"process_owner_id"?: string | null,"recommended_added"?: NonNullable<Json>,"recommended_label"?: string,"recommended_route"?: string,"rule_ids"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "pathways_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pathways_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: true
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pathways_pilot_branch_id_fkey"
      columns: ["pilot_branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pathways_process_owner_id_fkey"
      columns: ["process_owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"omang_numbers": {
                  Row: { "omang": string,"updated_at": string,"user_id": string }
                  Insert: { "omang": string,"updated_at"?: string,"user_id": string }
                  Update: { "omang"?: string,"updated_at"?: string,"user_id"?: string }
                  Relationships: []
                },"profiles": {
                  Row: {
                    "ai_opt_in": boolean,"branch_id": string | null,"created_at": string,"department_id": string | null,"email": string | null,"full_name": string,"id": string,"is_staff": boolean,"locale": string,"district": string | null,"phone": string | null,"staff_verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_opt_in"?: boolean,"branch_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"email"?: string | null,"full_name"?: string,"id": string,"is_staff"?: boolean,"locale"?: string,"district"?: string | null,"phone"?: string | null,"staff_verified_at"?: string | null
                  }
                  Update: {
                    "ai_opt_in"?: boolean,"branch_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"is_staff"?: boolean,"locale"?: string,"district"?: string | null,"phone"?: string | null,"staff_verified_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    }
                  ]
                },"regulators": {
                  Row: {
                    "abbreviation": string | null,"email": string | null,"id": string,"name": string,"phone": string | null,"position": number,"remit": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "abbreviation"?: string | null,"email"?: string | null,"id"?: string,"name": string,"phone"?: string | null,"position"?: number,"remit": string,"website"?: string | null
                  }
                  Update: {
                    "abbreviation"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"phone"?: string | null,"position"?: number,"remit"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"required_documents": {
                  Row: {
                    "active": boolean,"help": string | null,"id": string,"label": string,"position": number,"required": boolean,"track_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"help"?: string | null,"id"?: string,"label": string,"position"?: number,"required"?: boolean,"track_key": string
                  }
                  Update: {
                    "active"?: boolean,"help"?: string | null,"id"?: string,"label"?: string,"position"?: number,"required"?: boolean,"track_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "required_documents_track_key_fkey"
      columns: ["track_key"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["key"]
    }
                  ]
                },"roles": {
                  Row: {
                    "description": string | null,"is_staff_role": boolean,"key": string,"label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_staff_role"?: boolean,"key": string,"label": string
                  }
                  Update: {
                    "description"?: string | null,"is_staff_role"?: boolean,"key"?: string,"label"?: string
                  }
                  Relationships: [
                    
                  ]
                },"scores": {
                  Row: {
                    "comment": string | null,"criterion_key": string,"evaluator_id": string,"idea_id": string,"score": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"criterion_key": string,"evaluator_id": string,"idea_id": string,"score": number,"updated_at"?: string
                  }
                  Update: {
                    "comment"?: string | null,"criterion_key"?: string,"evaluator_id"?: string,"idea_id"?: string,"score"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scores_criterion_key_fkey"
      columns: ["criterion_key"]
isOneToOne: false
      referencedRelation: "criteria"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "scores_idea_id_evaluator_id_fkey"
      columns: ["idea_id","evaluator_id"]
isOneToOne: false
      referencedRelation: "assignments"
      referencedColumns: ["idea_id","evaluator_id"]
    }
                  ]
                },"stage_history": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"from_stage": string | null,"id": number,"idea_id": string,"note": string | null,"to_stage": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"from_stage"?: string | null,"id"?: number,"idea_id": string,"note"?: string | null,"to_stage": string
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"from_stage"?: string | null,"id"?: number,"idea_id"?: string,"note"?: string | null,"to_stage"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_history_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_history_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"stage_transitions": {
                  Row: {
                    "actor": string,"from_stage": string,"id": number,"to_stage": string,"track_key": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor": string,"from_stage": string,"id"?: number,"to_stage": string,"track_key"?: string | null
                  }
                  Update: {
                    "actor"?: string,"from_stage"?: string,"id"?: number,"to_stage"?: string,"track_key"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_transitions_from_stage_fkey"
      columns: ["from_stage"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "stage_transitions_to_stage_fkey"
      columns: ["to_stage"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "stage_transitions_track_key_fkey"
      columns: ["track_key"]
isOneToOne: false
      referencedRelation: "tracks"
      referencedColumns: ["key"]
    }
                  ]
                },"stages": {
                  Row: {
                    "is_terminal": boolean,"key": string,"label": string,"position": number,"public_label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "is_terminal"?: boolean,"key": string,"label": string,"position": number,"public_label": string
                  }
                  Update: {
                    "is_terminal"?: boolean,"key"?: string,"label"?: string,"position"?: number,"public_label"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "email_new_challenges": boolean,"email_status_updates": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "email_new_challenges"?: boolean,"email_status_updates"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "email_new_challenges"?: boolean,"email_status_updates"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"support_sla": {
                  Row: {
                    "example": string,"first_response": string,"id": string,"position": number,"resolution_target": string,"severity": string
                  }
                  ComputedFields: never
                  Insert: {
                    "example": string,"first_response": string,"id"?: string,"position"?: number,"resolution_target": string,"severity": string
                  }
                  Update: {
                    "example"?: string,"first_response"?: string,"id"?: string,"position"?: number,"resolution_target"?: string,"severity"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tracks": {
                  Row: {
                    "key": string,"label": string,"measures": NonNullable<Json>,"tagline": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"label": string,"measures"?: NonNullable<Json>,"tagline": string
                  }
                  Update: {
                    "key"?: string,"label"?: string,"measures"?: NonNullable<Json>,"tagline"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "granted_at": string,"granted_by": string | null,"role_key": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"granted_by"?: string | null,"role_key": string,"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"granted_by"?: string | null,"role_key"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_granted_by_fkey"
      columns: ["granted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_role_key_fkey"
      columns: ["role_key"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "_can_act":
{ Args: { "p_actor": string,"p_idea": string }; Returns: boolean
                           },
"_canonical_payload":
{ Args: { "p_idea": string,"p_issued": string,"p_version": number }; Returns: Json
                           },
"_issue_receipt":
{ Args: { "p_idea": string,"p_version": number }; Returns: string
                           },
"_move_stage":
{ Args: { "p_idea": string,"p_note"?: string,"p_to": string }; Returns: undefined
                           },
"_notify":
{ Args: { "p_body": string,"p_idea": string,"p_kind": string,"p_link": string,"p_title": string,"p_user": string }; Returns: undefined
                           },
"_rule_matches":
{ Args: { "p_idea": Omit<Database["ceda"]['Tables']["ideas"]['Row'], Database["ceda"]['Tables']["ideas"]['ComputedFields']>,"p_rule": Omit<Database["ceda"]['Tables']["pathway_rules"]['Row'], Database["ceda"]['Tables']["pathway_rules"]['ComputedFields']> }; Returns: boolean
                           },
"accept_conversation":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"agent_heartbeat":
{ Args: { "p_online": boolean }; Returns: undefined
                           },
"assign_evaluator":
{ Args: { "p_evaluator": string,"p_idea": string }; Returns: undefined
                           },
"awards_wall":
{ Args: Record<PropertyKey, never>; Returns: {
              "awarded_at": string,"ref": string,"summary": string,"title": string,"track_key": string
            }[]
                           },
"can_view_idea":
{ Args: { "p_idea": string }; Returns: boolean
                           },
"chat_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"claim_assisted_idea":
{ Args: { "p_token": string }; Returns: string
                           },
"confirm_pathway":
{ Args: { "p_added": Json,"p_idea": string,"p_reason"?: string,"p_route_key": string,"p_route_label": string }; Returns: undefined
                           },
"decide_appeal":
{ Args: { "p_appeal": string,"p_outcome": string,"p_reason": string }; Returns: undefined
                           },
"declare_coi":
{ Args: { "p_has_conflict": boolean,"p_idea": string,"p_note"?: string }; Returns: undefined
                           },
"has_role":
{ Args: { "p_role": string }; Returns: boolean
                           },
"has_staff_role":
{ Args: { "p_role": string }; Returns: boolean
                           },
"idea_scorecard":
{ Args: { "p_idea": string }; Returns: Json
                           },
"is_ceda_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_demo_account":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_claim_token":
{ Args: { "p_idea": string }; Returns: string
                           },
"log_event":
{ Args: { "p_action": string,"p_detail"?: Json,"p_idea"?: string }; Returns: undefined
                           },
"mark_handed_off":
{ Args: { "p_idea": string }; Returns: undefined
                           },
"mfa_ok":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_pathway":
{ Args: { "p_idea": string }; Returns: Json
                           },
"my_roles":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"public_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"queue_position":
{ Args: { "p_conversation": string }; Returns: number
                           },
"recommend_pathway":
{ Args: { "p_idea": string }; Returns: Json
                           },
"record_decision":
{ Args: { "p_idea": string,"p_next_step"?: string,"p_outcome": string,"p_public_source"?: string,"p_rationale": string,"p_reasons"?: (string)[] }; Returns: string
                           },
"request_appeal":
{ Args: { "p_grounds": string,"p_grounds_type": string,"p_idea": string }; Returns: string
                           },
"resolve_ticket":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"similar_ideas_for_staff":
{ Args: { "p_idea": string }; Returns: {
              "first_receipt_at": string,"idea_id": string,"ref": string,"similarity": number,"stage_key": string,"this_receipt_at": string,"title": string
            }[]
                           },
"similar_ideas_for_submitter":
{ Args: { "p_idea": string }; Returns: {
              "idea_id": string,"ref": string,"relation": string,"similarity": number,"title": string
            }[]
                           },
"start_assisted_consent":
{ Args: { "p_ai_consent": boolean,"p_branch": string,"p_email": string,"p_idea": string,"p_name": string }; Returns: string
                           },
"start_pilot":
{ Args: { "p_baseline": string,"p_branch": string,"p_idea": string,"p_start": string }; Returns: undefined
                           },
"submit_idea":
{ Args: { "p_idea": string }; Returns: Json
                           },
"submit_scores":
{ Args: { "p_idea": string,"p_overall": string }; Returns: undefined
                           },
"transition_idea":
{ Args: { "p_idea": string,"p_note"?: string,"p_to": string }; Returns: undefined
                           },
"verify_assisted_consent":
{ Args: { "p_code": string,"p_idea": string }; Returns: boolean
                           },
"verify_receipt":
{ Args: { "p_receipt": string,"p_sha256"?: string }; Returns: Json
                           },
"withdraw_idea":
{ Args: { "p_idea": string,"p_reason"?: string }; Returns: undefined
                           },
"district_report":
{ Args: Record<PropertyKey, never>; Returns: { district: string; innovators: number | null; ideas: number | null }[]
                           },
"withdraw_stale_feedback":
{ Args: Record<PropertyKey, never>; Returns: number
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "ceda">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "ceda": {
          Enums: {
            
          }
        }
} as const
