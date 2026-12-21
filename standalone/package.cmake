# Use the Soundor standalone-app revision verified by Centish PR 24.
cmake_minimum_required(VERSION 3.25)
file(REAL_PATH "${CMAKE_CURRENT_LIST_DIR}/.." root)
set(PLAYER_BUNDLE "${root}/.soundor/dist/vst3/Enemah.vst3")
if(NOT IS_DIRECTORY "${PLAYER_BUNDLE}")
  message(FATAL_ERROR "Build the release VST3 first with npm run build:vst3")
endif()

set(revision "f175c47cf1652014f65668637e75e973e8a392a7")
set(archive "${root}/work/soundor-${revision}.tar.gz")
file(MAKE_DIRECTORY "${root}/work")
file(DOWNLOAD "https://codeload.github.com/fredimachado/soundor/tar.gz/${revision}"
  "${archive}" TLS_VERIFY ON
  EXPECTED_HASH SHA256=ef715bdf332417251ff858100206d54a198971d952616180513ce670cce7a6b3)
set(source "soundor-${revision}/hosts/vst3-host")
file(ARCHIVE_EXTRACT INPUT "${archive}" DESTINATION "${root}/work" PATTERNS "${source}/*")

set(PLAYER_NAME "Enemah Live")
set(PLAYER_TOOLBAR ON)
set(PLAYER_FRAMES 128)
string(SUBSTRING "${revision}" 0 12 short_revision)
set(PLAYER_BUILD "${root}/work/player-${short_revision}")
set(PLAYER_OUT "${PLAYER_BUILD}/packages")
if(CMAKE_HOST_WIN32)
  set(PLAYER_ICON "${root}/assets/enemah.ico")
elseif(CMAKE_HOST_APPLE)
  set(PLAYER_ICON "${root}/assets/enemah.icns")
endif()
# The packager builds the host, stages its licenses and checks the bundled
# plugin without opening a device. It leaves the checked app in ${folder}.
include("${root}/work/${source}/cmake/Standalone.cmake")
set(stage "${root}/staging/Live")
if(NOT IS_DIRECTORY "${folder}")
  message(FATAL_ERROR "Soundor did not produce a standalone app")
endif()

file(MAKE_DIRECTORY "${stage}")
if(CMAKE_HOST_APPLE)
  file(COPY "${folder}" DESTINATION "${stage}")
else()
  file(COPY "${folder}/" DESTINATION "${stage}")
  if(CMAKE_HOST_WIN32)
    execute_process(COMMAND "${stage}/Enemah Live.exe" --check
      WORKING_DIRECTORY "${stage}" TIMEOUT 30 COMMAND_ERROR_IS_FATAL ANY)
  else()
    file(COPY "${root}/assets/enemah.png" DESTINATION "${stage}")
  endif()
endif()

file(WRITE "${stage}/Source.txt"
  "Enemah: https://github.com/fredimachado/Enemah\n"
  "Soundor player and dependency build scripts: https://github.com/fredimachado/soundor/tree/${revision}/hosts/vst3-host\n")
