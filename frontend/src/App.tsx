import { Route, Routes } from 'react-router'
import { RequireSignIn } from './auth/RequireSignIn'
import { SettingsPage } from './company/SettingsPage'
import { AppShell } from './components/AppShell/AppShell'
import { NotFound } from './components/NotFound'
import { ContactPage } from './crm/contacts/ContactPage'
import { ContactsPage } from './crm/contacts/ContactsPage'
import { DashboardPage } from './crm/dashboard/DashboardPage'
import { DealPage } from './crm/deals/DealPage'
import { DealsPage } from './crm/deals/DealsPage'
import { OrganizationPage } from './crm/organizations/OrganizationPage'
import { OrganizationsPage } from './crm/organizations/OrganizationsPage'
import { PipelinePage } from './crm/pipeline/PipelinePage'
import { GlobalSearch } from './crm/search/GlobalSearch'

/** Every page needs a signed-in person (AUTH-2). */
export function App() {
  return (
    <RequireSignIn>
      <Routes>
        <Route element={<AppShell Search={GlobalSearch} />}>
          <Route index element={<DashboardPage />} />
          <Route path="pipeline" element={<PipelinePage />} />
          <Route path="deals" element={<DealsPage />} />
          <Route path="deals/:id" element={<DealPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="contacts/:id" element={<ContactPage />} />
          <Route path="organizations" element={<OrganizationsPage />} />
          <Route path="organizations/:id" element={<OrganizationPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </RequireSignIn>
  )
}
