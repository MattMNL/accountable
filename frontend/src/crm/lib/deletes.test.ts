import { describe, expect, it } from 'vitest'
import { chooseLanguage } from '../../test/language'
import { deleteActivityQuestion, deleteContactQuestion, deleteDealQuestion, deleteOrganizationQuestion, deleteQuestion } from './deletes'

describe('deleting an organization', () => {
  it("names it, gives the counts and says it can't be undone", () => {
    expect(deleteOrganizationQuestion('Northwind Traders', { deals: 3, activities: 14, contacts: 5 })).toEqual({
      title: 'Delete Northwind Traders?',
      body: [
        'This also deletes its 3 deals and their 14 activities.',
        'Its 5 contacts stay, without an organization.',
        "You can't undo this.",
      ],
      confirm: 'Delete organization',
      done: 'Organization deleted',
    })
  })

  it('uses the singular for one', () => {
    expect(deleteOrganizationQuestion('Halcyon Bank', { deals: 1, activities: 1, contacts: 1 }).body).toEqual([
      'This also deletes its 1 deal and its 1 activity.',
      'Its 1 contact stays, without an organization.',
      "You can't undo this.",
    ])
  })

  it('leaves out a line with a count of zero', () => {
    expect(deleteOrganizationQuestion('Halcyon Bank', { deals: 2, activities: 0, contacts: 0 }).body).toEqual([
      'This also deletes its 2 deals.',
      "You can't undo this.",
    ])
    expect(deleteOrganizationQuestion('Halcyon Bank', { deals: 0, activities: 0, contacts: 4 }).body).toEqual([
      'Its 4 contacts stay, without an organization.',
      "You can't undo this.",
    ])
    expect(deleteOrganizationQuestion('Halcyon Bank', { deals: 0, activities: 0, contacts: 0 }).body).toEqual(["You can't undo this."])
  })
})

describe('deleting a contact', () => {
  it('gives the activities that go and the deals that stay', () => {
    expect(deleteContactQuestion('Grace Liu', { activities: 4, deals: 2 })).toEqual({
      title: 'Delete Grace Liu?',
      body: ['This also deletes the 4 activities logged on them.', 'Their 2 deals stay, without a main contact.', "You can't undo this."],
      confirm: 'Delete contact',
      done: 'Contact deleted',
    })
    expect(deleteContactQuestion('Grace Liu', { activities: 1, deals: 1 }).body).toEqual([
      'This also deletes the 1 activity logged on them.',
      'Their 1 deal stays, without a main contact.',
      "You can't undo this.",
    ])
    expect(deleteContactQuestion('Grace Liu', { activities: 0, deals: 0 }).body).toEqual(["You can't undo this."])
  })
})

describe('deleting a deal or an activity', () => {
  it('gives the deal’s activities', () => {
    expect(deleteDealQuestion('Pilot project', { activities: 6 })).toEqual({
      title: 'Delete Pilot project?',
      body: ['This also deletes its 6 activities.', "You can't undo this."],
      confirm: 'Delete deal',
      done: 'Deal deleted',
    })
    expect(deleteDealQuestion('Pilot project', { activities: 1 }).body?.[0]).toBe('This also deletes its 1 activity.')
    expect(deleteDealQuestion('Pilot project', { activities: 0 }).body).toEqual(["You can't undo this."])
  })

  it('asks about an activity by its type', () => {
    expect(deleteActivityQuestion('call')).toEqual({
      title: 'Delete this call?',
      body: ["You can't undo this."],
      confirm: 'Delete activity',
      done: 'Activity deleted',
    })
  })

  it('waits for the counts', () => {
    expect(deleteQuestion({ kind: 'deal', name: 'Pilot project', impact: undefined })).toEqual({
      title: 'Delete Pilot project?',
      body: null,
      confirm: 'Delete deal',
      done: 'Deal deleted',
    })
    expect(deleteQuestion({ kind: 'contact', name: 'Grace Liu', impact: { activities: 0, deals: 0 } })?.confirm).toBe('Delete contact')
  })

  it('asks about each kind of record once its counts are in', () => {
    expect(deleteQuestion({ kind: 'organization', name: 'Halcyon Bank', impact: { deals: 1, activities: 0, contacts: 0 } }).body).toEqual(
      deleteOrganizationQuestion('Halcyon Bank', { deals: 1, activities: 0, contacts: 0 }).body,
    )
    expect(deleteQuestion({ kind: 'deal', name: 'Pilot project', impact: { activities: 2 } })).toEqual(
      deleteDealQuestion('Pilot project', { activities: 2 }),
    )
    expect(deleteQuestion({ kind: 'organization', name: 'Halcyon Bank', impact: undefined }).body).toBeNull()
  })
})

describe('in Dutch and Spanish', () => {
  it('asks in whole sentences, in the singular and the plural', () => {
    chooseLanguage('nl')
    expect(deleteOrganizationQuestion('Halcyon Bank', { deals: 3, activities: 1, contacts: 5 })).toEqual({
      title: 'Halcyon Bank verwijderen?',
      body: [
        'Dit verwijdert ook 3 deals en 1 activiteit.',
        '5 contacten blijven bestaan, zonder organisatie.',
        'Je kunt dit niet ongedaan maken.',
      ],
      confirm: 'Organisatie verwijderen',
      done: 'Organisatie verwijderd',
    })
    chooseLanguage('es')
    expect(deleteContactQuestion('Grace Liu', { activities: 1, deals: 2 })).toEqual({
      title: '¿Eliminar Grace Liu?',
      body: [
        'También se eliminará 1 actividad registrada en este contacto.',
        'Sus 2 negocios se conservan, sin contacto principal.',
        'No puedes deshacer esta acción.',
      ],
      confirm: 'Eliminar contacto',
      done: 'Contacto eliminado',
    })
  })

  it('has a sentence for each type of activity, whose words differ', () => {
    chooseLanguage('nl')
    expect((['note', 'call', 'email', 'meeting'] as const).map((type) => deleteActivityQuestion(type).title)).toEqual([
      'Deze notitie verwijderen?',
      'Dit gesprek verwijderen?',
      'Deze e-mail verwijderen?',
      'Deze afspraak verwijderen?',
    ])
  })
})
