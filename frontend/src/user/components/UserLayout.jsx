import { Outlet } from 'react-router-dom'
import UserSidebar from './UserSidebar'

export default function UserLayout() {
  return (
    <section
      className="bg-white py-3 md:py-[1.5rem] overflow-x-hidden"
      style={{ fontFamily: "'Inter', sans-serif", fontWeight: 400 }}
    >
      <div className="w-full max-w-[1140px] mx-auto px-[15px]">
        <div className="flex flex-col md:flex-row items-stretch md:items-start gap-3 md:gap-0">
          {/* Left Sidebar */}
          <UserSidebar />

          {/* Main Content */}
          <div className="flex-1 min-w-0 w-full md:pl-[15px] overflow-x-hidden">
            <Outlet />
          </div>
        </div>
      </div>
    </section>
  )
}