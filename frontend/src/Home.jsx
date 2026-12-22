
import React from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  CarFront,
  Bike,
  ShieldCheck,
  Clock,
  Navigation,
  ArrowRight,
  Search,
  CheckCircle2,
  Menu,
} from "lucide-react";

const Home = () => {
  return (
    <div className="min-h-screen bg-[#071525] text-white">

      {/* NAVBAR */}
      <nav className="flex items-center justify-between px-6 md:px-16 py-5 border-b border-white/10">
        <Link to="/" className="flex items-center gap-2">
          <div className="bg-green-400 p-2 rounded-xl">
            <CarFront className="text-[#071525]" size={25} />
          </div>
          <span className="text-2xl font-bold">
            Easy<span className="text-green-400">Park</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-9 text-gray-300">
          <a href="#home" className="hover:text-green-400">Home</a>
          <a href="#features" className="hover:text-green-400">Features</a>
          <a href="#how" className="hover:text-green-400">How It Works</a>
          <a href="#about" className="hover:text-green-400">About</a>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="hidden sm:block px-5 py-2.5 rounded-lg border border-white/30 hover:border-green-400 hover:text-green-400 transition"
          >
            Login
          </Link>

          <Link
            to="/register"
            className="bg-green-400 text-[#071525] font-semibold px-5 py-2.5 rounded-lg hover:bg-green-300 transition"
          >
            Sign Up
          </Link>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section
        id="home"
        className="px-6 md:px-16 py-20 md:py-28 grid md:grid-cols-2 gap-14 items-center"
      >
        <div>
          <div className="inline-flex items-center gap-2 bg-green-400/10 border border-green-400/20 text-green-400 px-4 py-2 rounded-full text-sm mb-7">
            <MapPin size={16} />
            Smart Parking Made Simple
          </div>

          <h1 className="text-5xl md:text-7xl font-bold leading-tight">
            Parking Made
            <span className="text-green-400"> Simple.</span>
            <br />
            Life Made
            <span className="text-green-400"> Easier.</span>
          </h1>

          <p className="text-gray-400 text-lg mt-7 leading-8 max-w-xl">
            Stop wasting time searching for parking.
            Discover nearby parking spaces, compare prices
            and reserve your spot before you arrive.
          </p>

          <div className="flex flex-wrap gap-4 mt-9">
            <Link
              to="/parking"
              className="flex items-center gap-2 bg-green-400 text-[#071525] font-bold px-7 py-4 rounded-xl hover:bg-green-300 transition"
            >
              Find Parking <ArrowRight size={19} />
            </Link>

            <a
              href="#how"
              className="border border-white/20 px-7 py-4 rounded-xl hover:bg-white/10 transition"
            >
              How It Works
            </a>
          </div>

          <div className="flex flex-wrap gap-7 mt-12 text-sm text-gray-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="text-green-400" size={19} />
              Easy Reservations
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="text-green-400" size={19} />
              Real-Time Availability
            </div>
          </div>
        </div>

        {/* HERO IMAGE */}
        <div className="relative">
          <div className="absolute -inset-5 bg-green-400/10 blur-3xl rounded-full" />

          <div className="relative rounded-3xl overflow-hidden border border-white/10 shadow-2xl">
            <img
              src="https://images.unsplash.com/photo-1590674899484-d5640e854abe?w=1200"
              alt="Modern parking garage"
              className="w-full h-[430px] object-cover"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-[#071525] via-transparent to-transparent" />

            <div className="absolute bottom-6 left-6 right-6 bg-[#10263a]/95 backdrop-blur-md p-5 rounded-2xl border border-white/10">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-gray-400 text-sm">Your next parking spot</p>
                  <h3 className="text-xl font-bold mt-1">Just a few clicks away!</h3>
                </div>
                <div className="bg-green-400 p-3 rounded-xl">
                  <Navigation className="text-[#071525]" />
                </div>
              </div>
            </div>
          </div>

          <div className="absolute -top-6 -right-5 bg-white text-[#071525] p-4 rounded-2xl shadow-xl hidden md:block">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="text-green-500" />
              <span className="font-bold">Smart Parking</span>
            </div>
            <p className="text-gray-500 text-sm mt-1">Book before you arrive</p>
          </div>
        </div>
      </section>

      {/* SEARCH SECTION */}
      <section className="px-6 md:px-16 pb-20">
        <div className="bg-[#10263a] border border-white/10 rounded-2xl p-6 md:p-8">
          <div className="grid md:grid-cols-3 gap-5 items-end">

            <div>
              <label className="text-gray-400 text-sm mb-3 block">
                Where do you want to park?
              </label>
              <div className="flex items-center gap-3 bg-[#071525] border border-white/10 p-4 rounded-xl">
                <MapPin className="text-green-400" />
                <input
                  placeholder="Enter location or destination"
                  className="bg-transparent outline-none w-full text-white placeholder-gray-500"
                />
              </div>
            </div>

            <div>
              <label className="text-gray-400 text-sm mb-3 block">
                Select Vehicle
              </label>
              <div className="flex gap-3">
                <button className="flex-1 flex justify-center items-center gap-2 p-4 bg-[#071525] border border-green-400 rounded-xl">
                  <CarFront className="text-green-400" />
                  Car
                </button>
                <button className="flex-1 flex justify-center items-center gap-2 p-4 bg-[#071525] border border-white/10 rounded-xl hover:border-green-400">
                  <Bike className="text-green-400" />
                  Bike
                </button>
              </div>
            </div>

            <Link
              to="/parking"
              className="bg-green-400 text-[#071525] font-bold p-4 rounded-xl flex justify-center items-center gap-2 hover:bg-green-300 transition"
            >
              <Search size={20} />
              Search Parking
            </Link>

          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="px-6 md:px-16 py-20 bg-[#0b1d30]">
        <div className="text-center mb-14">
          <p className="text-green-400 font-semibold tracking-widest uppercase text-sm">
            Why EasyPark?
          </p>
          <h2 className="text-4xl md:text-5xl font-bold mt-4">
            Parking Without the Hassle
          </h2>
          <p className="text-gray-400 mt-4">
            Everything you need for a smarter parking experience.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: <MapPin size={30} />,
              title: "Nearby Parking",
              desc: "Discover parking spaces close to your destination."
            },
            {
              icon: <Clock size={30} />,
              title: "Advance Booking",
              desc: "Reserve your parking slot before reaching."
            },
            {
              icon: <ShieldCheck size={30} />,
              title: "Secure Booking",
              desc: "Enjoy a simple and reliable reservation process."
            },
            {
              icon: <Navigation size={30} />,
              title: "Easy Navigation",
              desc: "Find parking locations with ease."
            }
          ].map((item, index) => (
            <div
              key={index}
              className="bg-[#10263a] p-7 rounded-2xl border border-white/10 hover:border-green-400/60 hover:-translate-y-2 transition duration-300"
            >
              <div className="text-green-400 bg-green-400/10 w-14 h-14 rounded-xl flex items-center justify-center">
                {item.icon}
              </div>
              <h3 className="text-xl font-bold mt-6">{item.title}</h3>
              <p className="text-gray-400 mt-3 leading-7">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="px-6 md:px-16 py-24">
        <div className="text-center mb-16">
          <p className="text-green-400 uppercase tracking-widest text-sm font-semibold">
            Simple Process
          </p>
          <h2 className="text-4xl font-bold mt-4">How EasyPark Works</h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {[
            ["01", "Search Location", "Enter your destination and find nearby parking."],
            ["02", "Choose Parking", "Compare available parking spaces and prices."],
            ["03", "Reserve Slot", "Select your time and reserve your parking space."],
            ["04", "Park & Enjoy", "Arrive at your reserved parking spot hassle-free."]
          ].map((step, index) => (
            <div key={index} className="text-center">
              <div className="text-4xl font-bold text-green-400 mb-5">
                {step[0]}
              </div>
              <h3 className="text-xl font-bold">{step[1]}</h3>
              <p className="text-gray-400 mt-3 leading-7">{step[2]}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT / CTA */}
      <section id="about" className="px-6 md:px-16 pb-24">
        <div className="bg-gradient-to-r from-green-400 to-emerald-500 rounded-3xl p-10 md:p-16 text-[#071525] text-center">
          <h2 className="text-4xl md:text-5xl font-bold">
            Your Parking Spot Is Waiting!
          </h2>
          <p className="mt-5 text-lg max-w-2xl mx-auto">
            Make every journey easier. Find, compare and reserve your parking
            space with EasyPark.
          </p>
          <Link
            to="/register"
            className="inline-flex items-center gap-2 mt-8 bg-[#071525] text-white px-8 py-4 rounded-xl font-bold hover:bg-[#10263a] transition"
          >
            Get Started <ArrowRight size={20} />
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/10 px-6 md:px-16 py-9">
        <div className="flex flex-col md:flex-row justify-between gap-5 items-center">
          <h2 className="text-2xl font-bold">
            Easy<span className="text-green-400">Park</span>
          </h2>
          <p className="text-gray-500 text-sm">
            © 2026 EasyPark. Smart Parking, Simplified.
          </p>
          <a
            href="https://github.com/KGSLikith/Easypark"
            target="_blank"
            rel="noreferrer"
            className="text-gray-400 hover:text-green-400"
          >
            GitHub
          </a>
        </div>
      </footer>

    </div>
  );
};

export default Home;
