import type { Access, FieldAccess } from 'payload'
import { isStaff } from './access'

export const staffOnlyAccess: Access = ({ req }) => isStaff(req.user)

export const staffOnlyFieldAccess: FieldAccess = ({ req }) => isStaff(req.user)
