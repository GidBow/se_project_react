import { useState, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import "../index.css";
import Header from "./Header";
import Main from "./Main";
import Footer from "./Footer";
import ItemModal from "./ItemModal";
import { getWeather, filterWeatherData } from "../utils/weatherAPI";
import { defaultCoordinates, apiKey } from "../utils/constants";
import CurrentTemperatureUnitContext from "../contexts/CurrentTemperatureUnitContext";
import AddItemModal from "./AddItemModal";
import LoginModal from "./LoginModal";
import RegisterModal from "./RegisterModal";
import Profile from "./Profile";
import ProtectedRoute from "./ProtectedRoute";
import {
  getItems,
  addItems,
  deleteItem,
  updateProfile,
  addCardLike,
  removeCardLike,
} from "../utils/api";
import { signIn, signUp, checkToken } from "../utils/auth";
import CurrentUserContext from "../contexts/CurrentUserContext";

function App() {
  const navigate = useNavigate();
  const [weatherData, setWeatherData] = useState({
    type: "",
    temp: { F: 999, C: 999 },
    city: "",
    condition: "",
    isDay: false,
  });
  const [activeModal, setActiveModal] = useState("");
  const [selectedCard, setSelectedCard] = useState({});
  const [currentTemperatureUnit, setCurrentTemperatureUnit] = useState("F");
  const [clothingItems, setClothingItems] = useState([]);
  const [isUsingFallbackLocation, setIsUsingFallbackLocation] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [hasLoginError, setHasLoginError] = useState(false);

  const handleRequestError = (message, error) => {
    console.warn(message, error);
  };

  const handleToggleSwitchChange = () => {
    setCurrentTemperatureUnit(currentTemperatureUnit === "F" ? "C" : "F");
  };

  const handleCardClick = (card) => {
    setActiveModal("preview");
    setSelectedCard(card);
  };
  const handleCardLike = (item) => {
    const token = localStorage.getItem("jwt");
    const isLiked = item.likes?.includes(currentUser?._id);
    const updateLike = isLiked ? removeCardLike : addCardLike;

    updateLike(item._id, token)
      .then((updatedItem) => {
        setClothingItems((items) =>
          items.map((currentItem) =>
            currentItem._id === updatedItem._id ? updatedItem : currentItem,
          ),
        );
      })
      .catch((error) => {
        handleRequestError("Unable to update like status.", error);
      });
  };
  const handleAddClick = () => {
    setActiveModal("add-garment");
  };

  const handleDeleteClick = (card) => {
    setActiveModal("delete");
    setSelectedCard(card);
  };

  const handleLoginClick = () => {
    setHasLoginError(false);
    setActiveModal("login");
  };

  const handleEditProfileModalOpen = () => {
    setIsEditProfileModalOpen(true);
  };

  const handleEditProfileModalClose = () => {
    setIsEditProfileModalOpen(false);
  };

  const handleUpdateProfile = ({ name, avatar }) => {
    const token = localStorage.getItem("jwt");

    updateProfile({ name, avatar }, token)
      .then((updatedUser) => {
        setCurrentUser(updatedUser);
        handleEditProfileModalClose();
      })
      .catch((error) => {
        handleRequestError("Unable to update profile.", error);
      });
  };

  const handleLogin = ({ email, password }) => {
    signIn({ email, password })
      .then((res) => {
        if (res.token) {
          setHasLoginError(false);
          localStorage.setItem("jwt", res.token);
          checkToken(res.token)
            .then((user) => {
              setCurrentUser(user);
              setIsLoggedIn(true);
              navigate("/");
              closeModal();
            })
            .catch((error) => {
              handleRequestError("Unable to validate login session.", error);
            });
        }
      })
      .catch((error) => {
        setHasLoginError(error === "Error: 401");
        handleRequestError("Unable to sign in.", error);
      });
  };

  const handleRegister = ({ name, avatar, email, password }) => {
    signUp({ name, avatar, email, password })
      .then(() => signIn({ email, password }))
      .then(({ token }) => {
        if (!token) {
          throw new Error("Sign-in response did not include a token");
        }

        localStorage.setItem("jwt", token);
        return checkToken(token);
      })
      .then((user) => {
        setCurrentUser(user);
        setIsLoggedIn(true);
        navigate("/");
        closeModal();
      })
      .catch((error) => {
        handleRequestError("Unable to register account.", error);
      });
  };

  const handleLogout = () => {
    localStorage.removeItem("jwt");
    setCurrentUser(null);
    setIsLoggedIn(false);
    closeModal();
    navigate("/");
  };

  const onDeleteItemHandler = (item_Id) => {
    const token = localStorage.getItem("jwt");

    deleteItem(item_Id, token)
      .then(() => {
        const filteredArray = clothingItems.filter((item) => {
          return item._id !== item_Id;
        });
        setClothingItems(filteredArray);
        closeModal();
      })
      .catch((error) => {
        handleRequestError("Unable to delete item.", error);
      });
  };

  const onAddItems = (inputValues) => {
    const token = localStorage.getItem("jwt");
    const newCardData = {
      name: inputValues.name,
      imageUrl: inputValues.imageUrl,
      weather: inputValues.weather,
    };
    addItems(newCardData, token)
      .then((data) => {
        setClothingItems([data, ...clothingItems]);
        closeModal();
      })
      .catch((error) => {
        handleRequestError("Unable to add clothing item.", error);
      });
  };

  const closeModal = () => {
    setActiveModal("");
    setHasLoginError(false);
  };

  useEffect(() => {
    const token = localStorage.getItem("jwt");

    if (!token) {
      setIsAuthLoading(false);
      return;
    }

    checkToken(token)
      .then((user) => {
        setCurrentUser(user);
        setIsLoggedIn(true);
      })
      .catch((error) => {
        handleRequestError("Unable to restore login session.", error);
        localStorage.removeItem("jwt");
        setCurrentUser(null);
        setIsLoggedIn(false);
      })
      .finally(() => setIsAuthLoading(false));
  }, []);

  useEffect(() => {
    // Use Geolocation API to get user's location. On success use that, otherwise fall back to defaultCoordinates.
    const handleWeatherForCoords = (coords) => {
      getWeather(coords, apiKey)
        .then((data) => {
          const filteredData = filterWeatherData(data);
          setWeatherData(filteredData);
        })
        .catch((error) => {
          handleRequestError("Unable to fetch weather data. Using fallback values.", error);
        });
    };

    if (navigator && navigator.geolocation) {
      const geoOptions = {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60 * 1000,
      };
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          setIsUsingFallbackLocation(false);
          handleWeatherForCoords(coords);
        },
        (err) => {
          // If user denies or error occurs, fall back to default coordinates
          console.warn("Geolocation error, using default coordinates:", err);
          setIsUsingFallbackLocation(true);
          handleWeatherForCoords(defaultCoordinates);
        },
        geoOptions,
      );
    } else {
      // Geolocation not supported, use default
      setIsUsingFallbackLocation(true);
      handleWeatherForCoords(defaultCoordinates);
    }

    getItems()
      .then((data) => {
        setClothingItems([...data].reverse());
      })
      .catch((error) => {
        handleRequestError("Unable to load clothing items.", error);
        setClothingItems([]);
      });

    const closeByEscape = (e) => {
      if (e.key === "Escape") {
        closeModal();
      }
    };
    document.addEventListener("keydown", closeByEscape);

    return () => document.removeEventListener("keydown", closeByEscape);
  }, []);

  return (
    <CurrentUserContext.Provider
      value={{ currentUser, isLoggedIn, isAuthLoading }}
    >
      <CurrentTemperatureUnitContext.Provider
        value={{ currentTemperatureUnit, handleToggleSwitchChange }}
      >
        <div className="page">
          <div className="page__content">
            <Header
              handleAddClick={handleAddClick}
              handleLoginClick={handleLoginClick}
              weatherData={weatherData}
              isUsingFallbackLocation={isUsingFallbackLocation}
            />
            <Routes>
              <Route
                path="/"
                element={
                  <Main
                    weatherData={weatherData}
                    handleCardClick={handleCardClick}
                    onCardLike={handleCardLike}
                    clothingItems={clothingItems.filter(
                      (item) => item.owner === currentUser?._id,
                    )}
                  />
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile
                      onCardClick={handleCardClick}
                      onCardLike={handleCardLike}
                      handleAddClick={handleAddClick}
                      clothingItems={clothingItems}
                      isEditProfileModalOpen={isEditProfileModalOpen}
                      onEditProfileModalOpen={handleEditProfileModalOpen}
                      onEditProfileModalClose={handleEditProfileModalClose}
                      onUpdateProfile={handleUpdateProfile}
                      onLogout={handleLogout}
                    />
                  </ProtectedRoute>
                }
              />
            </Routes>

            <Footer />
          </div>
          <AddItemModal
            activeModal={activeModal}
            isOpen={activeModal === "add-garment"}
            onClose={closeModal}
            onAddItem={onAddItems}
          />
          <LoginModal
            isOpen={activeModal === "login"}
            onClose={closeModal}
            onLogin={handleLogin}
            hasLoginError={hasLoginError}
            onClearLoginError={() => setHasLoginError(false)}
            onSwitchToRegister={() => {
              setHasLoginError(false);
              setActiveModal("register");
            }}
          />
          <RegisterModal
            isOpen={activeModal === "register"}
            onClose={closeModal}
            onRegister={handleRegister}
            onSwitchToLogin={handleLoginClick}
          />
          <ItemModal
            isOpen={activeModal === "preview"}
            activeModal={activeModal}
            card={selectedCard}
            onClose={closeModal}
            onDeleteItemHandler={onDeleteItemHandler}
            handleDeleteClick={handleDeleteClick}
          />
        </div>
      </CurrentTemperatureUnitContext.Provider>
    </CurrentUserContext.Provider>
  );
}

export default App;
